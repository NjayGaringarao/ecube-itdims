"use client";

import { useRef } from "react";
import { CircleUserRound, Trash2, Upload } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Picture } from "@/components/ui/picture";
import { pictureMimeTypes, type PictureSaveProgress } from "../lib/profile-picture";
import { PictureProgress } from "./picture-progress";

type ProfilePictureProps = {
  src: string | File | null;
  alt: string;
  progress?: PictureSaveProgress | null;
  editor?: {
    label: string;
    inputLabel?: string;
    disabled?: boolean;
    choosePicture: (file: File) => void;
    removePicture?: () => void;
  };
};

export function ProfilePicture({ src, alt, progress, editor }: ProfilePictureProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="flex w-full justify-center md:justify-start">
      <div className="relative">
        {editor && (
          <input
            ref={input}
            type="file"
            accept={pictureMimeTypes.join(",")}
            aria-label={editor.inputLabel ?? "Choose picture"}
            disabled={editor.disabled}
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) editor.choosePicture(file);
              event.currentTarget.value = "";
            }}
          />
        )}
        <Picture
          src={src}
          alt={alt}
          size="xl"
          fallback={<CircleUserRound aria-hidden className="size-1/2 text-muted-foreground" />}
          optionsDisabled={editor?.disabled}
          options={
            editor && (
              <div className="flex flex-col gap-1">
                <Popover.Close asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full justify-start"
                    disabled={editor.disabled}
                    onClick={() => input.current?.click()}
                  >
                    <Upload className="size-4" />
                    {editor.label}
                  </Button>
                </Popover.Close>
                {editor.removePicture && (
                  <Popover.Close asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full justify-start"
                      disabled={editor.disabled}
                      onClick={editor.removePicture}
                    >
                      <Trash2 className="size-4" />
                      Remove picture
                    </Button>
                  </Popover.Close>
                )}
              </div>
            )
          }
        />
        {progress && <PictureProgress progress={progress} />}
      </div>
    </div>
  );
}
