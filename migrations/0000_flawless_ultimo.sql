CREATE TABLE "ai_synopsis_cache" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"date" date NOT NULL,
	"synopsis_data" jsonb NOT NULL,
	"research_quality_score" numeric(3, 2) DEFAULT '0.8',
	"generated_at" timestamp DEFAULT NOW(),
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chart_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"last_symbol" varchar(10) DEFAULT 'ES',
	"contract_type" varchar(10) DEFAULT 'mini',
	"timeframe" varchar(5) DEFAULT '5m',
	"indicators" jsonb DEFAULT '{"volume": true, "sma20": false, "sma50": true, "rsi": true}',
	"chart_zoom" real DEFAULT 1,
	"scroll_position" real DEFAULT 0,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT "chart_preferences_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "daily_summaries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"trade_date" date NOT NULL,
	"actual_trades_count" integer DEFAULT 0,
	"actual_pnl" numeric(10, 2) DEFAULT '0',
	"actual_wins" integer DEFAULT 0,
	"documented_trades_count" integer DEFAULT 0,
	"documented_pnl" numeric(10, 2) DEFAULT '0',
	"documented_wins" integer DEFAULT 0,
	"total_trades_count" integer DEFAULT 0,
	"total_pnl" numeric(10, 2) DEFAULT '0',
	"total_wins" integer DEFAULT 0,
	"top_strategies" text[] DEFAULT '{}',
	"created_at" timestamp DEFAULT NOW(),
	"updated_at" timestamp DEFAULT NOW()
);
--> statement-breakpoint
CREATE TABLE "import_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"filename" varchar(255) NOT NULL,
	"rows_processed" integer NOT NULL,
	"rows_imported" integer NOT NULL,
	"rows_failed" integer NOT NULL,
	"error_details" jsonb,
	"import_type" varchar(50) NOT NULL,
	"created_at" timestamp DEFAULT NOW()
);
--> statement-breakpoint
CREATE TABLE "strategy_combinations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"tag_combination" text[] NOT NULL,
	"combination_hash" varchar(64) NOT NULL,
	"total_trades" integer DEFAULT 0,
	"win_count" integer DEFAULT 0,
	"total_pnl" numeric(10, 2) DEFAULT '0',
	"avg_pnl" numeric(10, 2) DEFAULT '0',
	"win_rate" numeric(5, 2) DEFAULT '0',
	"profit_factor" numeric(8, 4) DEFAULT '0',
	"actual_trades" integer DEFAULT 0,
	"actual_pnl" numeric(10, 2) DEFAULT '0',
	"documented_trades" integer DEFAULT 0,
	"documented_pnl" numeric(10, 2) DEFAULT '0',
	"updated_at" timestamp DEFAULT NOW()
);
--> statement-breakpoint
CREATE TABLE "strategy_tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"tag_name" varchar(100) NOT NULL,
	"usage_count" integer DEFAULT 1,
	"total_trades" integer DEFAULT 0,
	"total_pnl" numeric(10, 2) DEFAULT '0',
	"win_count" integer DEFAULT 0,
	"created_at" timestamp DEFAULT NOW(),
	"updated_at" timestamp DEFAULT NOW()
);
--> statement-breakpoint
CREATE TABLE "synopsis_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"include_earnings" boolean DEFAULT true,
	"include_economic_events" boolean DEFAULT true,
	"include_fed_speakers" boolean DEFAULT true,
	"risk_tolerance" varchar(20) DEFAULT 'medium',
	"preferred_markets" text[] DEFAULT ARRAY['US', 'EU'],
	"auto_refresh" boolean DEFAULT true,
	"refresh_interval" integer DEFAULT 120
);
--> statement-breakpoint
CREATE TABLE "trades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"symbol" varchar(50) NOT NULL,
	"side" varchar(10) NOT NULL,
	"quantity" integer NOT NULL,
	"entry_price" numeric(10, 4) NOT NULL,
	"exit_price" numeric(10, 4),
	"entry_time" timestamp NOT NULL,
	"exit_time" timestamp,
	"trade_date" date NOT NULL,
	"pnl" numeric(10, 2),
	"commission" numeric(8, 2) DEFAULT '0',
	"strategy_tags" text[] DEFAULT '{}',
	"is_actual" boolean DEFAULT true,
	"notes" text,
	"setup_screenshot_url" text,
	"result_screenshot_url" text,
	"created_at" timestamp DEFAULT NOW(),
	"updated_at" timestamp DEFAULT NOW()
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"name" varchar(255) NOT NULL,
	"created_at" timestamp DEFAULT NOW(),
	"updated_at" timestamp DEFAULT NOW(),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "ai_synopsis_cache" ADD CONSTRAINT "ai_synopsis_cache_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chart_preferences" ADD CONSTRAINT "chart_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_summaries" ADD CONSTRAINT "daily_summaries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_logs" ADD CONSTRAINT "import_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategy_combinations" ADD CONSTRAINT "strategy_combinations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strategy_tags" ADD CONSTRAINT "strategy_tags_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "synopsis_preferences" ADD CONSTRAINT "synopsis_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trades" ADD CONSTRAINT "trades_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;