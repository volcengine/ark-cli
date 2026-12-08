# ByteDance Volcengine Ark: publish each model's facts in its models listing

- Upstream surface: Volcengine Ark API docs https://www.volcengine.com/docs/ark
  (OpenAI-compatible v3 endpoints on ark.cn-beijing.volces.com); CLI
  `volcengine/ark-cli`.
- Deliverables: `client/check.ts` (reference client, bun/node) and `server/`
  (a listing item whose `describedby` carries a model-layer facts document in
  the published shape, contract H4; fixture model follows the docs' own
  `doubao-seed-2-1-pro-260915` examples, limits illustrative).
- Integration point (host side): the models listing response — one descriptor
  per item from the route's own facts (H1-H5); client precedence is C4.
- Verification: `bun client/check.ts server/listing.json doubao-seed-2-1-pro-260915`
  prints `{"model":"doubao-seed-2-1-pro-260915","layer":"model","context":131072,"output":8192}`
  with digest and size verified.
