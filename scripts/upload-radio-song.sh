#!/usr/bin/env bash
# Upload an audio file as the folk-station song for a radio game, and point the game at it.
#   scripts/upload-radio-song.sh <day> <chain step index or -> <file.mp3> "<song title>"
# Main calendar only. Use "-" as the step when the day itself is a radio game (not a chain).
set -euo pipefail

DAY="$1"; STEP="$2"; FILE="$3"; TITLE="$4"
REF="bqxkqiugvsclczhnszlp"
TOKEN="${SUPABASE_ACCESS_TOKEN:-$(security find-generic-password -s 'Supabase CLI' -a supabase -w 2>/dev/null || true)}"
TOKEN="${TOKEN#go-keyring-base64:}"
if [[ "$TOKEN" != sbp_* ]]; then TOKEN="$(printf '%s' "$TOKEN" | base64 -d 2>/dev/null || true)"; fi
[[ "$TOKEN" == sbp_* ]] || { echo "No Supabase access token found." >&2; exit 1; }

KEY="$(curl -sS --fail "https://api.supabase.com/v1/projects/$REF/api-keys?reveal=true" -H "Authorization: Bearer $TOKEN" |
  python3 -c 'import json,sys; print(next(k["api_key"] for k in json.load(sys.stdin) if k["name"] == "service_role"))')"

EXT="${FILE##*.}"; EXT="$(printf '%s' "$EXT" | tr 'A-Z' 'a-z')"
case "$EXT" in mp3) TYPE=audio/mpeg ;; m4a) TYPE=audio/mp4 ;; aac) TYPE=audio/aac ;; ogg) TYPE=audio/ogg ;; wav) TYPE=audio/wav ;; *) echo "Unsupported file type: $EXT" >&2; exit 1 ;; esac
OBJ="day-$(printf '%02d' "$DAY")/$(uuidgen | tr 'A-Z' 'a-z').$EXT"

echo "Uploading to ${OBJ}…"
curl -sS --fail-with-body -X POST "https://$REF.supabase.co/storage/v1/object/quest-images/$OBJ" \
  -H "Authorization: Bearer $KEY" -H "apikey: $KEY" -H "Content-Type: $TYPE" \
  --data-binary @"$FILE" >/dev/null

if [[ "$STEP" == "-" ]]; then RPATH="{radio}"; else RPATH="{parts,$STEP,content,radio}"; fi
PATCH="$(python3 -c 'import json,sys; print(json.dumps({"song": sys.argv[1], "songTitle": sys.argv[2]}))' "$OBJ" "$TITLE")"
PATCH_SQL="${PATCH//\'/\'\'}"
echo "Linking it to day ${DAY}…"
"$(dirname "$0")/sql.sh" <<SQL
update public.quests
   set content = jsonb_set(content, '$RPATH', coalesce(content #> '$RPATH', '{}'::jsonb) || '$PATCH_SQL'::jsonb)
 where day = $DAY and calendar_id = public.main_calendar()
returning day, content #> '$RPATH' as radio;
SQL
