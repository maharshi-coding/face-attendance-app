"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CaptureRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/attendance");
  }, [router]);
  return (
    <div className="py-12 text-center text-muted-foreground">
      Redirecting to Capture…
    </div>
  );
}
