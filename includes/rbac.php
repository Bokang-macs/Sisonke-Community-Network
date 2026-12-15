<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Role-Based Access Control (RBAC)
 */

require_once dirname(__DIR__) . '/config/constants.php';
require_once __DIR__ . '/auth.php';

function sisonke_role_permissions(string $role): array
{
    $norm = normalize_role_slug($role);
    return match ($norm) {
        'platform_admin' => [
            'view_dashboard', 'submit_request', 'review_requests', 'verify_users',
            'verify_organisations', 'manage_campaigns', 'manage_schemes', 'view_analytics',
            'view_audit_logs', 'manage_safety', 'manage_security', 'export_reports',
            'assign_volunteers', 'manage_popia', 'manage_settings',
        ],
        'donor' => [
            'view_dashboard', 'search_needs', 'create_donation', 'create_pledge',
            'follow_campaigns', 'view_impact_reports', 'report_safety', 'manage_settings',
        ],
        'volunteer' => [
            'view_dashboard', 'browse_opportunities', 'apply_opportunity', 'update_delivery',
            'confirm_delivery', 'manage_availability', 'report_safety', 'manage_settings',
        ],
        default => [
            'view_dashboard', 'submit_request', 'track_requests', 'confirm_delivery',
            'browse_schemes', 'browse_opportunities', 'report_safety', 'manage_settings',
        ],
    };
}

function sisonke_allowed_views(string $role): array
{
    $norm = normalize_role_slug($role);
    return match ($norm) {
        'platform_admin' => [
            'overview', 'profile', 'notifications', 'admin_approvals',
            'needs_search', 'communities', 'organisations', 'assistance',
            'donations', 'matching', 'distributions', 'distribution_dashboard',
            'opportunities', 'notification_admin', 'volunteers', 'safety',
            'analytics', 'security', 'identity_admin', 'assistant',
            'audit', 'settings',
        ],
        'donor' => [
            'overview', 'profile', 'notifications', 'schemes',
            'discover', 'needs_search', 'communities', 'organisations',
            'donations', 'impact_stories', 'distributions',
            'opportunities', 'safety', 'assistant', 'settings',
        ],
        'volunteer' => [
            'overview', 'profile', 'notifications', 'schemes',
            'eligibility', 'needs_search', 'communities', 'organisations',
            'assistance', 'impact_stories', 'distributions',
            'opportunities', 'volunteers', 'safety', 'assistant', 'settings',
        ],
        default => [
            'overview', 'profile', 'notifications', 'household',
            'schemes', 'eligibility', 'needs_search', 'communities',
            'organisations', 'assistance', 'impact_stories', 'opportunities',
            'appeals', 'safety', 'assistant', 'settings',
        ],
    };
}

function sisonke_has_permission(?array $user, string $permission): bool
{
    if (!$user) {
        return false;
    }
    $perms = sisonke_role_permissions((string) ($user['role'] ?? 'community_member'));
    return in_array($permission, $perms, true);
}

function sisonke_is_admin(?array $user): bool
{
    if (!$user) {
        return false;
    }
    return normalize_role_slug((string) ($user['role'] ?? '')) === 'platform_admin';
}

function sisonke_require_admin(): array
{
    $user = sisonke_require_api_user();
    if (!sisonke_is_admin($user)) {
        json_response(['error' => 'Administrator privileges are required for this action.'], 403);
    }
    return $user;
}
