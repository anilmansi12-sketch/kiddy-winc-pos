'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Old /barcode route — barcodes were replaced by QR codes.
// Redirect to the QR Generator so old links/bookmarks keep working.
export default function QrRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace('/qr'); }, [router]);
  return <p>QR Generator has moved — redirecting…</p>;
}
