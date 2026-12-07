# Input: complete `arkcli auth apikey --format json` output ({hint, scope, items:[...]}),
# --arg id <observed numeric id as text>.
# Fail closed on a malformed envelope, unsafe/duplicate ids, or a missing/ambiguous match.
def safe_id: type == "number" and . > 0 and . <= 9007199254740991 and floor == .;
. as $list
| if ($list | type) != "object" or ($list.items | type) != "array" then
    error("expected a key list with a top-level items array: run `arkcli auth apikey --format json`")
  elif any($list.items[]; (.id | safe_id | not)) then
    error("invalid or unsafe id: use an exact-integer parser")
  elif ([$list.items[].id] | unique | length) != ($list.items | length) then
    error("duplicate id in key list")
  else $list end
| . as $inventory
| [$inventory.items[] | select((.id | tostring) == $id)] as $matches
| if ($matches | length) != 1 then error("expected one exact numeric id match") else
    ($matches[0] | {
      Id: .id,
      SID: (.sid // null),
      Name: (.name // null),
      ProjectName: (.project_name // null),
      Status: (.status // null),
      # `auth apikey --format json` does not expose these two fields.
      LastAccessTime: null,
      AccessControlInfo: null
    }) as $selected
    | {
        total_count: ($inventory.items | length),
        scope: ($inventory.scope // null),
        status_counts: ($inventory.items
          | map(if (.status | type) == "string" and (.status | length) > 0
                then .status else "__unknown__" end)
          | group_by(.) | map({status: .[0], count: length})),
        selected: $selected,
        missing_fields: ($selected | to_entries
          | map(select(.value == null or .value == "") | .key))
      }
  end
