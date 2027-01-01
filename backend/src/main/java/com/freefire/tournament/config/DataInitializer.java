package com.freefire.tournament.config;

import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.util.CodeGenerator;
import com.freefire.tournament.util.ImageCompressionUtil;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class DataInitializer implements CommandLineRunner {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JdbcTemplate jdbc;
    private final String adminEmail;
    private final String adminPassword;
    private final String adminUsername;

    public DataInitializer(UserRepository users, PasswordEncoder encoder, JdbcTemplate jdbc,
            @Value("${app.admin.email:}") String adminEmail,
            @Value("${app.admin.password:}") String adminPassword,
            @Value("${app.admin.username:Admin}") String adminUsername) {
        this.users = users;
        this.encoder = encoder;
        this.jdbc = jdbc;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
        this.adminUsername = adminUsername;
    }

    @Override
    @Transactional
    public void run(String... args) {
        repairLegacySchema();
        if (adminEmail == null || adminEmail.isBlank() || adminPassword == null || adminPassword.isBlank()) {
            System.out.println("EGL Admin account not initialized because ADMIN_EMAIL or ADMIN_PASSWORD is missing.");
            return;
        }
        if ("admin123".equals(adminPassword)) {
            throw new IllegalStateException("ADMIN_PASSWORD must be changed before starting the application.");
        }
        if (!users.existsByEmail(adminEmail)) {
            createAdmin();
            System.out.println("EGL Admin account initialized.");
        }
    }

    private void createAdmin() {
        User admin = new User();
        admin.setUid(CodeGenerator.uid());
        admin.setUsername(adminUsername);
        admin.setGameUid("ADMIN-" + CodeGenerator.uid());
        admin.setUpiId("admin@egl");
        admin.setEmail(adminEmail);
        admin.setPasswordHash(encoder.encode(adminPassword));
        admin.setRole(Role.ADMIN);
        admin.setEmailVerified(true);
        users.save(admin);
    }

    private void repairLegacySchema() {
        // Clean up any legacy unverified user accounts from the main users table
        jdbc.execute("delete from users where email_verified = false");
        jdbc.execute("alter table if exists matches add column if not exists team_only boolean not null default false");
        jdbc.execute("""
                do $$
                begin
                    if exists(select 1 from pg_type where typname = 'transaction_type') then
                        alter type transaction_type add value if not exists 'REFUND';
                        alter type transaction_type add value if not exists 'REFERRAL_BONUS';
                        alter type transaction_type add value if not exists 'REFERRAL_REWARD';
                        alter type transaction_type add value if not exists 'DAILY_TASK_REWARD';
                        alter type transaction_type add value if not exists 'STAR_REWARD';
                    end if;
                end $$;
                """);
        jdbc.execute(
                "alter table if exists wallet_transactions drop constraint if exists wallet_transactions_type_check");
        jdbc.execute(
                """
                        alter table if exists wallet_transactions
                        add constraint wallet_transactions_type_check
                        check (type in ('DEPOSIT', 'ENTRY_FEE', 'REFUND', 'REWARD', 'WITHDRAWAL', 'REFERRAL_BONUS', 'REFERRAL_REWARD', 'DAILY_TASK_REWARD', 'STAR_REWARD'))
                        """);
        jdbc.execute("alter table if exists matches add column if not exists room_id varchar(80)");
        jdbc.execute("alter table if exists matches add column if not exists room_password varchar(80)");
        jdbc.execute(
                "alter table if exists matches add column if not exists fourth_reward numeric(12,2) not null default 0");
        jdbc.execute(
                "alter table if exists matches add column if not exists fifth_reward numeric(12,2) not null default 0");
        jdbc.execute("alter table if exists matches alter column match_time drop not null");
        jdbc.execute("alter table if exists match_participants add column if not exists team_id bigint");
        jdbc.execute(
                "alter table if exists team_invites add column if not exists rejected boolean not null default false");
        jdbc.execute("alter table if exists team_invites add column if not exists note varchar(240)");
        jdbc.execute("alter table if exists team_invites add column if not exists response_note varchar(240)");
        jdbc.execute("alter table if exists team_invites add column if not exists rejected_at timestamptz");
        jdbc.execute("alter table if exists tournament_updates alter column message type varchar(4000)");
        jdbc.execute("alter table if exists user_notifications alter column message type varchar(4000)");
        jdbc.execute("alter table if exists user_notifications add column if not exists reference_id bigint");
        jdbc.execute(
                "alter table if exists user_notifications drop constraint if exists user_notifications_type_check");
        jdbc.execute("""
                alter table if exists user_notifications
                add constraint user_notifications_type_check
                check (type in ('PAYMENT', 'MATCH', 'UPDATE', 'MESSAGE', 'SUPPORT', 'ACCOUNT'))
                """);
        jdbc.execute("drop table if exists player_messages cascade");
        jdbc.execute("alter table if exists users drop column if exists referred_by_id");
        jdbc.execute("alter table if exists users drop column if exists referral_paid");
        jdbc.execute("alter table if exists users add column if not exists last_username_updated_at timestamptz");
        jdbc.execute("alter table if exists users add column if not exists referred_promo_code varchar(40)");
        jdbc.execute(
                "alter table if exists users add column if not exists logged_in_once boolean not null default false");
        jdbc.execute("alter table if exists users add column if not exists last_login_at timestamptz");
        jdbc.execute(
                "alter table if exists users add column if not exists cycle_winning_points numeric(12,2) not null default 0");
        jdbc.execute("alter table if exists users add column if not exists points_cycle_key varchar(20)");
        String activeCycleKey = com.freefire.tournament.util.LeaderboardCycleUtil.currentCycle().cycleKey();
        jdbc.update("""
                update users
                set cycle_winning_points = winning_points,
                    points_cycle_key = ?
                where points_cycle_key is null
                """, activeCycleKey);
        jdbc.execute("alter table if exists users drop constraint if exists users_role_check");
        jdbc.execute("""
                alter table if exists users
                add constraint users_role_check
                check (role in ('USER', 'CONTROLLER', 'MASTER_CONTROLLER', 'ADMIN', 'INFLUENCER'))
                """);
        jdbc.execute("alter table if exists pending_registrations add column if not exists promo_code varchar(40)");
        jdbc.execute("alter table if exists pending_registrations drop column if exists referral_code");
        jdbc.execute("""
                create table if not exists user_screenshots (
                    user_id bigint primary key,
                    screenshot_url text not null,
                    updated_at timestamptz not null default now()
                )
                """);
        jdbc.execute("""
                do $$
                begin
                    if exists (
                        select 1 from information_schema.columns
                        where table_name = 'users' and column_name = 'profile_screenshot_url'
                    ) then
                        alter table users alter column profile_screenshot_url drop not null;
                        insert into user_screenshots (user_id, screenshot_url, updated_at)
                        select id, profile_screenshot_url, current_timestamp
                        from users
                        where profile_screenshot_url is not null
                          and trim(profile_screenshot_url) <> ''
                          and profile_screenshot_url not in ('Staff account', 'Backend seeded admin account')
                        on conflict (user_id) do nothing;
                        update users set profile_screenshot_url = null where profile_screenshot_url is not null;
                    end if;
                end $$;
                """);
        jdbc.execute(
                """
                        alter table if exists player_referrals add column if not exists master_approved boolean not null default false
                        """);
        jdbc.execute("alter table if exists player_referrals add column if not exists master_approved_at timestamptz");
        jdbc.execute(
                "alter table if exists player_referrals add column if not exists master_rejected boolean not null default false");
        jdbc.execute("alter table if exists player_referrals add column if not exists master_rejected_at timestamptz");
        jdbc.execute("""
                update player_referrals
                set master_approved = true,
                    master_approved_at = coalesce(master_approved_at, referrer_collected_at, current_timestamp)
                where referrer_collected = true and master_approved = false
                """);
        jdbc.execute("""
                update player_referrals
                set referrer_collect_available = false
                where referrer_collected = false and master_approved = false and referrer_collect_available = true
                """);
        jdbc.execute(
                "alter table if exists matches add column if not exists per_kill_reward numeric(12,2) not null default 0");
        jdbc.execute("""
                create table if not exists daily_task_claims (
                    id bigserial primary key,
                    user_id bigint not null references users(id),
                    claim_date varchar(10) not null,
                    task_key varchar(32) not null,
                    reward_amount numeric(12,2) not null,
                    claimed_at timestamptz not null default now()
                )
                """);
        jdbc.execute(
                "create unique index if not exists uk_daily_task_claim_user_date_key on daily_task_claims (user_id, claim_date, task_key)");
        jdbc.execute("create index if not exists idx_daily_task_claims_claimed_at on daily_task_claims (claimed_at)");
        jdbc.execute(
                "create index if not exists idx_daily_task_claims_user_date on daily_task_claims (user_id, claim_date)");
        jdbc.execute(
                "create index if not exists idx_controller_reviews_match_reviewed on controller_reviews (match_id, reviewed_at)");
        jdbc.execute("""
                create table if not exists lobby_point_rules (
                    id bigserial primary key,
                    min_total_points numeric(12,2) not null,
                    min_entry_fee numeric(12,2) not null,
                    active boolean not null default true,
                    updated_at timestamptz not null default now()
                )
                """);
        Long existingRuleCount = jdbc.queryForObject("select count(*) from lobby_point_rules", Long.class);
        if (existingRuleCount != null && existingRuleCount == 0L) {
            jdbc.update(
                    "insert into lobby_point_rules (min_total_points, min_entry_fee, active, updated_at) values (?, ?, true, current_timestamp)",
                    new java.math.BigDecimal("250.00"),
                    new java.math.BigDecimal("30.00"));
        }
        jdbc.execute("alter table if exists users add column if not exists star_balance bigint not null default 0");
        jdbc.execute("""
                create table if not exists reward_wheel_spins (
                    id bigserial primary key,
                    user_id bigint not null references users(id),
                    spin_date varchar(10) not null,
                    stars_won integer not null,
                    spun_at timestamptz not null default now()
                )
                """);
        jdbc.execute(
                "create unique index if not exists uk_reward_wheel_user_date on reward_wheel_spins (user_id, spin_date)");
        jdbc.execute("create index if not exists idx_reward_wheel_spun_at on reward_wheel_spins (spun_at)");
        jdbc.execute(
                "create index if not exists idx_reward_wheel_user_date on reward_wheel_spins (user_id, spin_date)");
        compressOversizedScreenshots();
    }

    private void compressOversizedScreenshots() {
        long lastId = 0L;
        while (true) {
            var rows = jdbc.queryForList(
                    "select user_id, screenshot_url from user_screenshots where length(screenshot_url) > ? and user_id > ? order by user_id asc limit 20",
                    ImageCompressionUtil.DEFAULT_MAX_CHARS,
                    lastId);
            if (rows.isEmpty()) {
                break;
            }
            for (var row : rows) {
                long userId = ((Number) row.get("user_id")).longValue();
                lastId = userId;
                String raw = (String) row.get("screenshot_url");
                String shrunk = ImageCompressionUtil.compressDataUrlIfOversized(raw);
                if (shrunk != null && shrunk.length() < raw.length()) {
                    jdbc.update(
                            "update user_screenshots set screenshot_url = ?, updated_at = current_timestamp where user_id = ?",
                            shrunk, userId);
                }
            }
        }
    }
}
