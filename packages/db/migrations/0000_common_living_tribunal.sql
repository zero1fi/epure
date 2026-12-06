CREATE TYPE "public"."category" AS ENUM('cpu', 'motherboard', 'gpu', 'ram', 'case', 'cooler', 'psu', 'storage', 'fan');--> statement-breakpoint
CREATE TABLE "brand" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" uuid NOT NULL,
	"snapshot" text NOT NULL,
	"ran_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read" integer NOT NULL,
	"inserted" integer NOT NULL,
	"updated" integer NOT NULL,
	"rejected" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" "category" NOT NULL,
	"brand_id" uuid NOT NULL,
	"name" text NOT NULL,
	"mpn" text,
	"description" text,
	"spec" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_identifier" (
	"product_id" uuid NOT NULL,
	"type" text NOT NULL,
	"value" text NOT NULL,
	CONSTRAINT "product_identifier_type_value_pk" PRIMARY KEY("type","value")
);
--> statement-breakpoint
CREATE TABLE "source" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"license" text NOT NULL,
	"commercial_use" boolean NOT NULL,
	"history_allowed" boolean NOT NULL,
	CONSTRAINT "source_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "spec_fact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"field" text NOT NULL,
	"value" jsonb,
	"source_id" uuid NOT NULL,
	"source_url" text NOT NULL,
	"retrieved_at" date NOT NULL,
	"verified_at" date
);
--> statement-breakpoint
ALTER TABLE "import_run" ADD CONSTRAINT "import_run_source_id_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_brand_id_brand_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brand"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_identifier" ADD CONSTRAINT "product_identifier_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spec_fact" ADD CONSTRAINT "spec_fact_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spec_fact" ADD CONSTRAINT "spec_fact_source_id_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "brand_name_ci" ON "brand" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "product_brand_mpn" ON "product" USING btree ("brand_id","mpn");--> statement-breakpoint
CREATE INDEX "product_category" ON "product" USING btree ("category");--> statement-breakpoint
CREATE UNIQUE INDEX "spec_fact_unique" ON "spec_fact" USING btree ("product_id","field","source_id");