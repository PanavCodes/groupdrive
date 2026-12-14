"use client";

import * as React from "react";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";
import { JoinPoolSheet, type JoinSheetVariantOption } from "./JoinPoolSheet";

export function StartPoolButton({
  citySlug = LAUNCH_MARKET_CITY_SLUG,
  cityName = "Mumbai",
  modelId,
  modelTitle = "Selected Model",
  variantId,
  variants,
  isBuyerSignedIn,
  hasVerifiedPhone,
  label = "Start a Pool in This City",
  size = "md",
  variant = "primary",
}: {
  citySlug?: "mumbai";
  cityName?: string;
  modelId: string;
  modelTitle?: string;
  variantId: string;
  variants?: JoinSheetVariantOption[];
  isBuyerSignedIn: boolean;
  hasVerifiedPhone?: boolean;
  nextPath?: string;
  label?: string;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary";
}) {
  const sheetVariants: JoinSheetVariantOption[] =
    variants && variants.length > 0
      ? variants
      : [
          {
            id: variantId,
            name: "Standard Variant",
            fuel: "petrol",
            transmission: "MT",
            estimatedOnRoadPaise: 100_000_000,
          },
        ];

  return (
    <JoinPoolSheet
      mode="start"
      citySlug={citySlug}
      cityName={cityName}
      modelId={modelId}
      modelTitle={modelTitle}
      variants={sheetVariants}
      initialVariantId={variantId}
      isBuyerSignedIn={isBuyerSignedIn}
      hasVerifiedPhone={hasVerifiedPhone}
      triggerLabel={label}
      triggerSize={size}
      triggerVariant={variant}
    />
  );
}
