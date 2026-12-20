

### Inventory smoke evidence

The upgraded utility executed in read-only mode and produced `READ_ONLY_NO_DELETE` with 25 paginated table entries. Auth enumeration remained explicitly `not enumerated` because no service-role credential is accepted. The Storage inventory attempted the valid bucket/object listing flow but the connected environment returned HTTP 404 `PGRST125` for the Storage API path; no object was downloaded, published, changed, or deleted. This is recorded as a blocked Storage inventory/runtime dependency rather than as an empty bucket result.
