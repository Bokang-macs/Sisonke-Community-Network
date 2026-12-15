#!/usr/bin/env bash
# Sisonke Community Network — Live HTTP Security Smoke Test
# Usage: bash tests/smoke.sh http://localhost/Sisonke-Community-Network
# Tests: strict 16-cell actor isolation matrix (HTTP 403), missing CSRF (403),
#        cross-owner request access (404), and brute-force lockout (429 after 6 bad logins).

set -euo pipefail

BASE_URL="${1:-http://localhost/Sisonke-Community-Network}"
DEMO_PASS="${DEMO_PASSWORD:-Machete@15}"
FAIL=0
PASS=0
TMPDIR="$(mktemp -d)"
trap 'rm -rf "$TMPDIR"' EXIT

check_code() {
  local label="$1"
  local expected="$2"
  local actual="$3"
  if [[ "$actual" == "$expected" ]]; then
    echo "PASS [$actual] $label"
    PASS=$((PASS + 1))
  else
    echo "FAIL [got $actual, want $expected] $label"
    FAIL=$((FAIL + 1))
  fi
}

login_role() {
  local email="$1"
  local jar="$2"
  local csrf
  csrf="$(curl -s -c "$jar" "$BASE_URL/api/auth/me" | sed -n 's/.*"csrfToken":"\([^"]*\)".*/\1/p' | head -n1)"
  curl -s -b "$jar" -c "$jar" -o /dev/null -w "%{http_code}" \
    -X POST "$BASE_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -H "X-CSRF-Token: $csrf" \
    -d "{\"email\":\"$email\",\"password\":\"$DEMO_PASS\"}"
}

http_code() {
  local jar="$1"
  local path="$2"
  curl -s -b "$jar" -o /dev/null -w "%{http_code}" "$BASE_URL$path"
}

echo "=== Sisonke Live HTTP Security Smoke Test ==="
echo "Target: $BASE_URL"
echo ""

ADMIN_JAR="$TMPDIR/admin.cookies"
DONOR_JAR="$TMPDIR/donor.cookies"
MEMBER_JAR="$TMPDIR/member.cookies"
VOL_JAR="$TMPDIR/vol.cookies"

# 1. Missing CSRF token on state-changing POST must return 403
NO_CSRF_CODE="$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/auth/login" -H "Content-Type: application/json" -d '{"email":"x@y.test","password":"wrong"}')"
check_code "POST /api/auth/login without CSRF token -> 403" "403" "$NO_CSRF_CODE"

# 2. Authenticate all 4 roles
check_code "Admin login" "200" "$(login_role "admin@sisonke.test" "$ADMIN_JAR")"
check_code "Donor login" "200" "$(login_role "donor.ubuntu@sisonke.test" "$DONOR_JAR")"
check_code "Member login" "200" "$(login_role "thandi.member@sisonke.test" "$MEMBER_JAR")"
check_code "Volunteer login" "200" "$(login_role "kagiso.volunteer@sisonke.test" "$VOL_JAR")"

# 3. Strict 16-cell Actor Isolation Matrix
check_code "Admin -> Admin portal" "200" "$(http_code "$ADMIN_JAR" "/admin/pages/dashboard.php")"
check_code "Admin -> Donor portal (DENY)" "403" "$(http_code "$ADMIN_JAR" "/actors/donators/pages/dashboard.php")"
check_code "Admin -> Member portal (DENY)" "403" "$(http_code "$ADMIN_JAR" "/actors/members/pages/dashboard.php")"
check_code "Admin -> Volunteer portal (DENY)" "403" "$(http_code "$ADMIN_JAR" "/actors/volunteers/pages/dashboard.php")"

check_code "Donor -> Donor portal" "200" "$(http_code "$DONOR_JAR" "/actors/donators/pages/dashboard.php")"
check_code "Donor -> Admin portal (DENY)" "403" "$(http_code "$DONOR_JAR" "/admin/pages/dashboard.php")"
check_code "Donor -> Member portal (DENY)" "403" "$(http_code "$DONOR_JAR" "/actors/members/pages/dashboard.php")"
check_code "Donor -> Volunteer portal (DENY)" "403" "$(http_code "$DONOR_JAR" "/actors/volunteers/pages/dashboard.php")"

check_code "Member -> Member portal" "200" "$(http_code "$MEMBER_JAR" "/actors/members/pages/dashboard.php")"
check_code "Member -> Admin portal (DENY)" "403" "$(http_code "$MEMBER_JAR" "/admin/pages/dashboard.php")"
check_code "Member -> Donor portal (DENY)" "403" "$(http_code "$MEMBER_JAR" "/actors/donators/pages/dashboard.php")"
check_code "Member -> Volunteer portal (DENY)" "403" "$(http_code "$MEMBER_JAR" "/actors/volunteers/pages/dashboard.php")"

check_code "Volunteer -> Volunteer portal" "200" "$(http_code "$VOL_JAR" "/actors/volunteers/pages/dashboard.php")"
check_code "Volunteer -> Admin portal (DENY)" "403" "$(http_code "$VOL_JAR" "/admin/pages/dashboard.php")"
check_code "Volunteer -> Donor portal (DENY)" "403" "$(http_code "$VOL_JAR" "/actors/donators/pages/dashboard.php")"
check_code "Volunteer -> Member portal (DENY)" "403" "$(http_code "$VOL_JAR" "/actors/members/pages/dashboard.php")"

# 4. Cross-role admin API protections
check_code "Donor -> /api/audit/verify (DENY)" "403" "$(http_code "$DONOR_JAR" "/api/audit/verify")"
check_code "Volunteer -> /api/admin/distribution-metrics (DENY)" "403" "$(http_code "$VOL_JAR" "/api/admin/distribution-metrics")"
check_code "Member -> /api/admin/organisations (DENY)" "403" "$(http_code "$MEMBER_JAR" "/api/admin/organisations")"
check_code "Admin -> /api/audit/verify (ALLOW)" "200" "$(http_code "$ADMIN_JAR" "/api/audit/verify")"

# 5. Cross-owner access check (Member #2 trying Member #3's request #2 -> 404)
MEMBER_CSRF="$(curl -s -b "$MEMBER_JAR" "$BASE_URL/api/auth/me" | sed -n 's/.*"csrfToken":"\([^"]*\)".*/\1/p' | head -n1)"
OTHER_REQ_CODE="$(curl -s -b "$MEMBER_JAR" -o /dev/null -w "%{http_code}" \
  -X POST "$BASE_URL/api/workflow/requests/2/confirm-receipt" \
  -H "Content-Type: application/json" \
  -H "X-CSRF-Token: $MEMBER_CSRF" \
  -d '{"quantity_received":1}')"
check_code "Member -> confirm receipt on another member's request -> 404" "404" "$OTHER_REQ_CODE"

# 6. Brute-force lockout: 6 wrong passwords on a synthetic email -> 429
BF_JAR="$TMPDIR/bf.cookies"
BF_CSRF="$(curl -s -c "$BF_JAR" "$BASE_URL/api/auth/me" | sed -n 's/.*"csrfToken":"\([^"]*\)".*/\1/p' | head -n1)"
LAST_CODE=""
for i in 1 2 3 4 5 6; do
  LAST_CODE="$(curl -s -b "$BF_JAR" -c "$BF_JAR" -o /dev/null -w "%{http_code}" \
    -X POST "$BASE_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -H "X-CSRF-Token: $BF_CSRF" \
    -d '{"email":"smoketest.lockout@sisonke.test","password":"wrong-password"}')"
done
check_code "6 consecutive wrong logins -> 429 lockout" "429" "$LAST_CODE"

echo ""
echo "=== Summary: $PASS passed, $FAIL failed ==="
exit $((FAIL == 0 ? 0 : 1))
