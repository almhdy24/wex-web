import React from 'react';

/** "خصم المتجر 3%": the percent is isolated left-to-right so it reads 3% (never %3) inside Arabic text. */
export default function DiscountLabel({ percent }) {
  const n = Number(percent);
  return (
    <>
      خصم المتجر{Number.isFinite(n) && n > 0 ? <>{' '}<bdi dir="ltr">{n}%</bdi></> : null}
    </>
  );
}
