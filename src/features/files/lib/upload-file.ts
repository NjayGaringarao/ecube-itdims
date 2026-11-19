import type {
  FileResult,
  UploadAuthorization,
  UploadProgress,
} from "./types";

export const uploadFile = async (
  authorization: UploadAuthorization,
  file: File,
  onProgress?: (progress: UploadProgress) => void,
  signal?: AbortSignal,
): Promise<FileResult<string>> => {
  
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    const failed = () =>
      resolve({
        ok: false,
        error: "File upload failed. Your saved record is unchanged.",
      });

    request.open("PUT", authorization.uploadUrl);
    
    request.setRequestHeader("Content-Type", file.type);
    
    request.upload.addEventListener("progress", (event) => {
      onProgress?.({
        loaded: event.loaded,
        total: event.lengthComputable ? event.total : null,
      });
    });
    
    request.addEventListener("load", () => {
      if (request.status >= 200 && request.status < 300)
        resolve({ ok: true, data: authorization.id });
      else failed();
    });
    
    request.addEventListener("error", failed);
    
    request.addEventListener("abort", failed);

    const abort = () => request.abort();
    if (signal?.aborted) {
      failed();
      return;
    }
    
    signal?.addEventListener("abort", abort, { once: true });
    
    request.addEventListener(
      "loadend",
      () => signal?.removeEventListener("abort", abort),
      { once: true },
    );

    // No consumer mutation has started; a failed request leaves the caller's draft intact.
    request.send(file);
  });
};
