export class UploadUrlResDto {
  uploadUrl: string;
  /**
   * The future permanent public URL — store this value in the MeAgain record.
   * The file will be accessible at this URL only after confirmUpload() is called.
   */
  publicUrl: string;
  /**
   * The temporary public URL for previewing immediately after uploading.
   * This URL becomes unavailable after confirmUpload() promotes and deletes the temp file.
   */
  tempPublicUrl: string;
  /**
   * The temporary R2 key (recipes/temp/...).
   * Pass this back to the backend when saving the file so the server
   * can call confirmUpload() to promote the file to permanent storage.
   */
  tempKey: string;
}
