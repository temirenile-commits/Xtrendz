External reference used during implementation

- Supabase Storage serving/downloads: https://supabase.com/docs/guides/storage/serving/downloads
  Relevant verified behavior: public buckets use /storage/v1/object/public/{bucket}/{path}; private buckets require signed URLs or authenticated object access. The frontend uses the Storage REST signed-URL flow for private post media and never embeds a service-role key.
