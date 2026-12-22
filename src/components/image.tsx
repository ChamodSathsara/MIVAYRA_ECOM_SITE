"use client";
import Image, { type ImageLoaderProps, type ImageProps } from "next/image";

/** Cloudinary resizes and picks AVIF/WebP itself; everything else goes through Next's own optimiser. */
const cloudinaryLoader = ({ src, width, quality }: ImageLoaderProps) => src.replace("/upload/", `/upload/f_auto,q_${quality ?? "auto"},c_limit,w_${width}/`);
export function Img(props: ImageProps) {
  const cloud = typeof props.src === "string" && props.src.includes("res.cloudinary.com") && props.src.includes("/upload/");
  // eslint-disable-next-line jsx-a11y/alt-text
  return <Image {...props} {...(cloud ? { loader: cloudinaryLoader } : {})} />;
}
