"use client";

import { useState } from "react";
import { Shirt } from "lucide-react";
import type { ImageAsset } from "@/lib/types";

/** Rasm: avval xira kichik nusxa, keyin asl rasm silliq paydo bo'ladi */
export function Img({
  image,
  alt = "",
  thumb,
  className = "",
  aspect = "3/4",
  priority,
  rounded = "rounded-2xl",
  fit = "cover",
}: {
  image?: ImageAsset | null;
  alt?: string;
  thumb?: boolean;
  className?: string;
  aspect?: string;
  priority?: boolean;
  rounded?: string;
  fit?: "cover" | "contain";
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const src = image ? (thumb && image.thumb ? image.thumb : image.url) : null;
  return (
    <div
      className={`relative overflow-hidden bg-bg2 ${rounded} ${className}`}
      style={{
        aspectRatio: aspect,
        backgroundImage: image?.lqip ? `url(${image.lqip})` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`absolute inset-0 size-full transition-opacity duration-300 ${fit === "cover" ? "object-cover" : "object-contain"} ${loaded ? "opacity-100" : "opacity-0"}`}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-faint">
          <Shirt className="size-1/4 max-h-12 max-w-12" strokeWidth={1.4} />
        </div>
      )}
    </div>
  );
}
