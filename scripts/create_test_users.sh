#!/bin/bash
set -a && source "$(dirname "$0")/../.env" && set +a

BASE="$SUPABASE_URL/auth/v1/admin/users"
AUTH="-H \"apikey: $SUPABASE_SERVICE_ROLE_KEY\" -H \"Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY\" -H \"Content-Type: application/json\""

create_user() {
  local email="$1" name="$2" role="$3" pass="$4"
  local result=$(curl -s -X POST "$BASE" \
    -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
    -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$email\",\"password\":\"$pass\",\"email_confirm\":true,\"user_metadata\":{\"full_name\":\"$name\",\"role\":\"$role\"}}")
  local id=$(echo "$result" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('id','ERROR: '+d.get('message','unknown')))" 2>/dev/null)
  echo "$role | $name | $email → $id"
}

echo "Creating test users..."
create_user "admin@quill.test"   "Alex Admin"    "Admin"   "Test@Quill1"
create_user "manager@quill.test" "Maria Manager" "Manager" "Test@Quill2"
create_user "member@quill.test"  "Sam Member"    "Member"  "Test@Quill3"
create_user "client@quill.test"  "Chris Client"  "Client"  "Test@Quill4"
echo "Done."
