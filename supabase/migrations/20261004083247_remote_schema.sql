SET local check_function_bodies = off;

CREATE TABLE "public"."campaigns" (
  "id"             uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "created_at"     timestamp with time zone NOT NULL DEFAULT now(),
  "user_id"        uuid,
  "business"       text,
  "product"        text,
  "ads"            text,
  "strategy"       text,
  "prediction"     text,
  "budget_plan"    text,
  "campaign_score" text,
  "landing_page"   text,
  "product_image"  text,
  "image_url"      text,
  "budget"         numeric,
  CONSTRAINT "campaigns_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."campaigns"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."payments" (
  "id"                  uuid                        NOT NULL DEFAULT extensions.uuid_generate_v4(),
  "user_email"          text,
  "plan"                text,
  "billing"             text,
  "amount"              integer,
  "razorpay_payment_id" text,
  "razorpay_order_id"   text,
  "created_at"          timestamp without time zone DEFAULT now(),
  CONSTRAINT "payments_pkey" PRIMARY KEY (id),
  CONSTRAINT "unique_payment_id" UNIQUE (razorpay_payment_id)
);

ALTER TABLE "public"."payments"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."profiles" (
  "id"                      uuid                     NOT NULL,
  "ai_credits"              integer                  DEFAULT 50,
  "ai_lock"                 boolean                  DEFAULT false,
  "created_at"              timestamp with time zone DEFAULT now(),
  "total_campaigns_created" integer                  DEFAULT 0,
  "plan"                    text                     DEFAULT 'free'::text,
  "plan_expires_at"         timestamp with time zone,
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."profiles"
  ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
begin
  insert into public.profiles (id)
  values (new.id);
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.increment_campaign_count (
  user_id uuid
)
  RETURNS void
  LANGUAGE plpgsql
  AS $function$
begin
  update profiles
  set total_campaigns_created = coalesce(total_campaigns_created, 0) + 1
  where id = user_id;
end;
$function$;

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE POLICY "Allow authenticated insert" ON "public"."campaigns"
  FOR INSERT
  TO PUBLIC
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Allow authenticated select" ON "public"."campaigns"
  FOR SELECT
  TO PUBLIC
  USING ((auth.uid() = user_id));

CREATE POLICY "Allow users to delete their own campaigns" ON "public"."campaigns"
  FOR DELETE
  TO PUBLIC
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their campaigns" ON "public"."campaigns"
  FOR SELECT
  TO PUBLIC
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert their own payments" ON "public"."payments"
  FOR INSERT
  TO PUBLIC
  WITH CHECK ((auth.email() = user_email));

CREATE POLICY "Users can update their own payments" ON "public"."payments"
  FOR UPDATE
  TO PUBLIC
  USING ((auth.email() = user_email))
  WITH CHECK ((auth.email() = user_email));

CREATE POLICY "Users can view their own payments" ON "public"."payments"
  FOR SELECT
  TO PUBLIC
  USING ((auth.email() = user_email));

CREATE POLICY "Users can read their profile" ON "public"."profiles"
  FOR SELECT
  TO PUBLIC
  USING ((auth.uid() = id));

CREATE POLICY "Users can update their profile credits" ON "public"."profiles"
  FOR UPDATE
  TO PUBLIC
  USING ((auth.uid() = id))
  WITH CHECK ((auth.uid() = id));

CREATE POLICY "user can read own profile" ON "public"."profiles"
  FOR SELECT
  TO PUBLIC
  USING ((auth.uid() = id));

ALTER PUBLICATION "supabase_realtime" ADD TABLE "public"."campaigns";

ALTER PUBLICATION "supabase_realtime" ADD TABLE "public"."payments";

ALTER PUBLICATION "supabase_realtime" ADD TABLE "public"."profiles";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."increment_campaign_count"(uuid) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."increment_campaign_count"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."increment_campaign_count"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."increment_campaign_count"(uuid) TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."campaigns" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."campaigns" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."campaigns" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."campaigns" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."payments" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."payments" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."payments" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."payments" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."profiles" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "service_role";

