"use client";

import NumberFlow, { type Format } from "@number-flow/react";

const DOLLARS: Format = { style: "currency", currency: "USD", maximumFractionDigits: 0 };

/** A sum of money whose digits roll to the new amount when the filter or the world changes. */
export const Money = ({ cents, className }: { cents: number; className?: string }) => <NumberFlow value={Math.round(cents / 100)} format={DOLLARS} locales="en-US" className={className} />;
export const Count = ({ value, suffix, className }: { value: number; suffix?: string; className?: string }) => <NumberFlow value={value} suffix={suffix} locales="en-US" className={className} />;
