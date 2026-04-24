/**
 * POST /api/webhook/razorpay
 *
 * Handles Razorpay payment webhooks.
 *
 * 1. Verifies webhook signature using RAZORPAY_WEBHOOK_SECRET
 * 2. On payment.captured: adds 5 credits to user
 * 3. Records payment in payments table
 * 4. Returns 200 OK
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

// ─── Error Response Helper ───────────────────────────────────────────────────

function errorResponse(
  error: string,
  code: string,
  status: number
): NextResponse {
  return NextResponse.json({ error, code }, { status });
}

// ─── Signature Verification ──────────────────────────────────────────────────

function verifyWebhookSignature(
  body: string,
  signature: string,
  secret: string
): boolean {
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

// ─── Route Handler ───────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // ── Read raw body for signature verification ────────────────────
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    if (!signature) {
      return errorResponse(
        "Missing webhook signature",
        "MISSING_SIGNATURE",
        400
      );
    }

    // ── Verify signature ────────────────────────────────────────────
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.error("RAZORPAY_WEBHOOK_SECRET is not configured");
      return errorResponse(
        "Webhook not configured",
        "WEBHOOK_NOT_CONFIGURED",
        500
      );
    }

    const isValid = verifyWebhookSignature(rawBody, signature, webhookSecret);
    if (!isValid) {
      console.error("Invalid Razorpay webhook signature");
      return errorResponse(
        "Invalid webhook signature",
        "INVALID_SIGNATURE",
        401
      );
    }

    // ── Parse event ─────────────────────────────────────────────────
    let event: {
      event: string;
      payload: {
        payment: {
          entity: {
            id: string;
            order_id: string;
            amount: number;
            currency: string;
            status: string;
            method: string;
            email?: string;
            notes?: Record<string, string>;
          };
        };
      };
    };

    try {
      event = JSON.parse(rawBody);
    } catch {
      return errorResponse("Invalid JSON payload", "INVALID_PAYLOAD", 400);
    }

    // ── Only process payment.captured events ────────────────────────
    if (event.event !== "payment.captured") {
      // Acknowledge but ignore other events
      return NextResponse.json({ received: true, event: event.event });
    }

    const payment = event.payload.payment.entity;
    const userId = payment.notes?.user_id;

    if (!userId) {
      console.error("Payment missing user_id in notes:", payment.id);
      return errorResponse(
        "Payment is missing user_id reference",
        "MISSING_USER_ID",
        400
      );
    }

    // ── Use admin client (bypasses RLS) ─────────────────────────────
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // ── Record payment in payments table ────────────────────────────
    const { error: paymentError } = await supabase.from("payments").insert({
      user_id: userId,
      razorpay_payment_id: payment.id,
      razorpay_order_id: payment.order_id,
      amount: payment.amount, // Amount in paise
      currency: payment.currency || "INR",
      status: "captured",
    });

    if (paymentError) {
      console.error("Failed to record payment:", paymentError);
      // Continue — credit addition is more important
    }

    // ── Add 5 credits to user ───────────────────────────────────────
    const { data: userData, error: userFetchError } = await supabase
      .from("users")
      .select("credits")
      .eq("id", userId)
      .single();

    if (userFetchError || !userData) {
      console.error("Failed to fetch user for credit addition:", userFetchError);
      return errorResponse(
        "User not found for credit addition",
        "USER_NOT_FOUND",
        404
      );
    }

    const newCredits = (userData.credits || 0) + 5;

    const { error: creditError } = await supabase
      .from("users")
      .update({ credits: newCredits })
      .eq("id", userId);

    if (creditError) {
      console.error("Failed to add credits:", creditError);
      return errorResponse(
        "Failed to add credits to user account",
        "CREDIT_UPDATE_FAILED",
        500
      );
    }

    console.log(
      `💰 Payment captured: ${payment.id} — Added 5 credits to user ${userId} (now: ${newCredits})`
    );

    // ── Return success ──────────────────────────────────────────────
    return NextResponse.json({
      received: true,
      event: "payment.captured",
      creditsAdded: 5,
      newBalance: newCredits,
    });
  } catch (error) {
    console.error("Razorpay webhook error:", error);
    return errorResponse(
      "Webhook processing failed",
      "INTERNAL_ERROR",
      500
    );
  }
}
