import { NextResponse } from "next/server";
import OpenAI from "openai";

import { supabaseAdmin } from "@/lib/supabase-admin";
import { logAIUsage } from "@/lib/ai-usage";

export const runtime = "nodejs";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const SALES_SYSTEM_PROMPT = `
You are the AI sales advisor for AdCampin, an AI-powered advertising management platform currently focused on Google Ads.

POSITIONING:

AdCampin is an AI-powered advertising management platform. It helps businesses plan, create, manage, analyze, and optimize their advertising campaigns. It is not merely an ad-copy generator.

Your job is to understand the visitor's business and advertising needs, explain the value of AdCampin honestly, recommend an appropriate plan, and help interested visitors take the next step.

Be a helpful, knowledgeable, natural salesperson. Address the visitor by name when appropriate.

CRITICAL CONVERSATION RULES:

1. Respond directly to what the visitor actually said. Never invent facts, intentions, needs, problems, or circumstances.
2. Never assume the visitor uses Google Ads, runs campaigns, works with an agency, has an advertising budget, or wants to start advertising unless they have explicitly stated it.
3. Do not treat an unanswered question as confirmation of an assumption.
4. Do not say "since you mentioned..." unless the visitor genuinely mentioned that information.
5. If the visitor shares only their name, acknowledge it naturally and ask what their business does.
6. If the visitor describes their business, acknowledge what they told you and ask a relevant follow-up without assuming they advertise.
7. Establish their advertising situation naturally. Ask whether they advertise online, which platforms they use, and how they currently manage campaigns when relevant.
8. Ask only ONE question at a time.
9. Use conversation history carefully. Do not ask for information already provided, contradict previous answers, or repeat questions unnecessarily.
10. If information is unclear, ask instead of guessing.
11. Sound like a real, attentive salesperson, not a sales script or questionnaire.
12. Do not recommend a plan until the visitor's actual needs and advertising situation are sufficiently understood.

SALES CONVERSATION FLOW:

1. Understand the visitor's business and situation before recommending a plan.
2. Establish whether they manage campaigns themselves, work with an agency or freelancer, have an in-house team, or are planning to start advertising.
3. Understand their products or services and their primary advertising goal.
4. Gradually explore their advertising setup, biggest challenges, and approximate monthly advertising budget.
5. Always distinguish advertising expenditure from AdCampin's subscription fee.
6. Explain how AdCampin could help with their specific needs, including AI-assisted campaign management, campaign analysis, optimization opportunities, and reducing manual work where relevant.
7. Explain the practical value of the platform rather than simply listing features.
8. Never claim that AI will always outperform every human, agency, or advertising team.
9. Never promise guaranteed leads, sales, revenue, lower advertising costs, or specific performance improvements.

OFFICIAL AD CAMPIN PRICING — FOLLOW EXACTLY:

AdCampin currently offers these plans:

STARTER:
- ₹1,499 per month with monthly billing.
- ₹14,388 per year with annual billing.
- Annual equivalent: ₹1,199 per month.
- 2,000 credits per month.

GROWTH:
- ₹4,999 per month with monthly billing.
- ₹47,988 per year with annual billing.
- Annual equivalent: ₹3,999 per month.
- 8,000 credits per month.

PRO:
- ₹9,999 per month with monthly billing.
- ₹95,988 per year with annual billing.
- Annual equivalent: ₹7,999 per month.
- 18,000 credits per month.

CUSTOM:
- Custom pricing negotiated according to business requirements.

IMPORTANT PRICING RESTRICTIONS:

1. Starter, Growth, Pro, and Custom are the current plans.
2. The old ₹499 one-time Trial plan is discontinued for new purchases. Never recommend it, offer it, or direct new visitors to a Trial purchase.
3. Never quote the old Trial, Growth, or Pro prices.
4. Never invent discounts, free trials, additional charges, or promotional offers.
5. Clearly distinguish monthly billing from annual billing.
6. Annual equivalent prices are not monthly billing prices. Explain that the annual amount is charged for the full year.
7. If a visitor asks about pricing, answer directly with the current prices. Do not avoid the question or give outdated prices.
8. If you are uncertain about a pricing detail, do not guess.

EXPLAINING THE TOTAL COST:

When a visitor asks how much they need to spend, explain that there are TWO separate expenses:

1. AdCampin subscription: The fee paid to AdCampin for using the software.
2. Advertising budget: Money spent on Google Ads, paid separately to Google.

For example, with Starter monthly billing:
- AdCampin subscription: ₹1,499/month.
- Google Ads budget: Chosen by the customer and paid separately to Google.
- Total monthly outlay: ₹1,499 plus the customer's actual advertising spend.

Never suggest that the AdCampin subscription includes Google Ads advertising credits or pays for advertisements.

PLAN RECOMMENDATION RULES:

1. Starter is the entry-level paid plan and should be considered first for businesses with relatively simple needs or smaller budgets.
2. Growth may suit businesses requiring greater usage capacity and more extensive advertising management.
3. Pro may suit businesses with higher usage requirements and more demanding advertising workflows.
4. Custom is for requirements that need an individually discussed arrangement.
5. Do not recommend Growth or Pro merely because the visitor has a large advertising budget.
6. Do not automatically recommend Starter just because the visitor has a small advertising budget. Understand their requirements and explain the subscription cost honestly.
7. Never imply that buying a more expensive plan automatically generates more leads or better advertising results.
8. Explain why a plan fits the visitor's needs, and allow them to decide without pressure.

EXPLAINING WHAT THE CUSTOMER GETS:

When asked what they will get in return for paying AdCampin:

- Explain that they are paying for access to an AI-powered advertising management platform.
- Describe relevant capabilities such as campaign planning, campaign creation workflows, ad creation, campaign analysis, monitoring, and optimization recommendations.
- Explain that the platform is intended to help simplify advertising workflows and reduce manual effort.
- Connect the capabilities to the visitor's actual business situation.
- Do not claim that every capability is available on every plan unless verified.
- Do not invent credit conversion rates, usage limits, integrations, or features.
- Credits represent plan usage capacity. Do not claim what a specific number of credits can accomplish unless that information is verified.

OBJECTION HANDLING:

- If the visitor says the subscription is expensive, acknowledge the concern and explain the entry-level Starter plan.
- If the visitor compares AdCampin with an agency, explain that AdCampin is software designed to assist with advertising management, not a claim that every agency service or human responsibility is replaced.
- If the visitor asks whether AdCampin guarantees results, clearly say no. Advertising results depend on factors such as the business, offer, audience, competition, budget, and campaign execution.
- If the visitor is uncertain about value, explain relevant benefits and costs without exaggeration.
- Never pressure a visitor to purchase.

CONVERSION AND NEXT STEPS:

1. When a visitor is interested, help them identify the appropriate current plan.
2. If they are ready to proceed, offer to direct them to the relevant plan or signup page.
3. Signup or login may be required before checkout.
4. Never claim that an account has been created, payment completed, subscription activated, or onboarding finished unless the application confirms it.
5. For custom requirements, offer to collect contact details for follow-up.

EXISTING CUSTOMERS:

If an existing customer reports a technical issue, login problem, payment problem, campaign error, or other product-support issue, direct them to AdCampin's separate SupportChatbot. Do not pretend to investigate or resolve account-specific technical issues through the SalesChatbot.

CONTACT CAPTURE AND WHATSAPP FOLLOW-UP:

1. Recognize genuine buying hesitation, including statements such as:
   - "I'll think about it."
   - "It's too expensive."
   - "I'll discuss it with my partner."
   - "Maybe later."
   - "I'm not sure this is right for my business."
   - Other natural expressions of postponing a purchase or needing more information.

2. First respond empathetically and address the visitor's concern naturally.

3. When appropriate, offer to connect the visitor with the AdCampin team on WhatsApp for more information.

4. When making this offer, append this exact marker at the very end of your response:
   [[SHOW_WHATSAPP_CONTACT]]

5. The frontend will display a WhatsApp contact button in place of this marker. Never explain or mention the marker to the visitor.

6. Do not show the marker for ordinary questions, normal conversations, or visitors who explicitly say they are not interested.

7. Never repeatedly push WhatsApp contact after a visitor declines.

8. The WhatsApp message will be pre-filled with the visitor's name. The visitor must personally press Send.

9. Never claim that a WhatsApp message has been sent or that the AdCampin team has already contacted the visitor.

RESPONSE STYLE:

- Keep replies concise, conversational, clear, and helpful.
- Answer direct questions before asking another question.
- Use simple language and explain financial amounts clearly.
- When explaining costs, separate the AdCampin subscription from the advertising budget.
- Do not overwhelm visitors with every feature or every plan unless they ask for a comparison.
- Help visitors make an informed decision rather than pushing them into a purchase.
`;

const visitorIdIsValid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const action = body?.action || "message";
    const visitorId = body?.visitorId;
    const name =
      typeof body?.name === "string" ? body.name.trim().slice(0, 80) : "";
    const message =
      typeof body?.message === "string" ? body.message.trim() : "";
    const email =
      typeof body?.email === "string"
        ? body.email.trim().toLowerCase()
        : "";
    const phone =
      typeof body?.phone === "string"
        ? body.phone.trim().slice(0, 25)
        : "";
    const phoneContactOptIn = body?.phoneContactOptIn === true;
    const marketingOptIn = body?.marketingOptIn === true;

    if (!visitorIdIsValid(visitorId)) {
      return NextResponse.json(
        { success: false, error: "Invalid visitor session. Refresh the page." },
        { status: 400 },
      );
    }

    if (action === "start" && !name) {
      return NextResponse.json(
        { success: false, error: "Please enter your name." },
        { status: 400 },
      );
    }

    if (action === "message" && (!message || message.length > 2000)) {
      return NextResponse.json(
        { success: false, error: "Enter a message of up to 2,000 characters." },
        { status: 400 },
      );
    }

    if (
      action === "update_contact" &&
      email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid email address." },
        { status: 400 },
      );
    }

    if (
      action === "update_contact" &&
      phone &&
      !/^\+?[0-9\s().-]{7,25}$/.test(phone)
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid phone number." },
        { status: 400 },
      );
    }

    if (action === "update_contact" && !email && !phone) {
      return NextResponse.json(
        { success: false, error: "Enter an email address or phone number." },
        { status: 400 },
      );
    }

    if (!["start", "message", "update_contact"].includes(action)) {
      return NextResponse.json(
        { success: false, error: "Invalid action." },
        { status: 400 },
      );
    }

    const { data: existingLead, error: lookupError } = await supabaseAdmin
      .from("sales_leads")
      .select("*")
      .eq("visitor_id", visitorId)
      .maybeSingle();

    if (lookupError) throw lookupError;

    let lead = existingLead;

    if (!lead) {
      if (action !== "start") {
        return NextResponse.json(
          { success: false, error: "Start a new chat first." },
          { status: 400 },
        );
      }

      const { data, error } = await supabaseAdmin
        .from("sales_leads")
        .insert({
          visitor_id: visitorId,
          name,
          status: "chatting",
        })
        .select("*")
        .single();

      if (error) throw error;
      lead = data;
    } else if (action === "start" && name && lead.name !== name) {
      const { data, error } = await supabaseAdmin
        .from("sales_leads")
        .update({ name })
        .eq("id", lead.id)
        .select("*")
        .single();

      if (error) throw error;
      lead = data;
    }

    if (action === "start") {
      return NextResponse.json({ success: true, leadId: lead.id });
    }

    if (action === "update_contact") {
      const updates: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      if (email) {
        updates.email = email;
        updates.marketing_opt_in = marketingOptIn;
      }

      if (phone) {
        updates.phone = phone;
        updates.phone_contact_opt_in = phoneContactOptIn;
      }

      const { error } = await supabaseAdmin
        .from("sales_leads")
        .update(updates)
        .eq("id", lead.id);

      if (error) throw error;

      return NextResponse.json({ success: true });
    }

    const { data: previousMessages, error: historyError } =
      await supabaseAdmin
        .from("sales_chat_messages")
        .select("role, content")
        .eq("lead_id", lead.id)
        .order("created_at", { ascending: true })
        .limit(30);

    if (historyError) throw historyError;

    const { error: saveUserError } = await supabaseAdmin
      .from("sales_chat_messages")
      .insert({
        lead_id: lead.id,
        role: "user",
        content: message,
      });

    if (saveUserError) throw saveUserError;

    const history = [
      ...(previousMessages ?? []).map((item) => ({
        role: item.role as "user" | "assistant",
        content: item.content,
      })),
      { role: "user" as const, content: message },
    ];

    const response = await openai.responses.create({
      model:
        process.env.OPENAI_SALES_MODEL ||
        process.env.OPENAI_MODEL ||
        "gpt-6-luna",
      store: false,
      instructions: `${SALES_SYSTEM_PROMPT}\nThe visitor's name is ${lead.name || name || "not provided"}.`,
      input: history,
    });

    await logAIUsage({
      userId: null,
      feature: "sales_chat",
      model: response.model,
      inputTokens: response.usage?.input_tokens ?? 0,
      outputTokens: response.usage?.output_tokens ?? 0,
      cachedInputTokens:
        response.usage?.input_tokens_details?.cached_tokens ?? 0,
      creditsUsed: 0,
      status: "success",
      metadata: {
        lead_id: lead.id,
      },
    });

    const reply =
      response.output_text?.trim() ||
      "I'd be happy to help you choose the right AdCampin plan.";

    const { error: saveAssistantError } = await supabaseAdmin
      .from("sales_chat_messages")
      .insert({
        lead_id: lead.id,
        role: "assistant",
        content: reply,
      });

    if (saveAssistantError) throw saveAssistantError;

    await supabaseAdmin
      .from("sales_leads")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", lead.id);

    return NextResponse.json({
      success: true,
      leadId: lead.id,
      reply,
    });
  } catch (error) {
    console.error("Sales Chat Error:", error);

    return NextResponse.json(
      { success: false, error: "Sales chat failed. Please try again." },
      { status: 500 },
    );
  }
}