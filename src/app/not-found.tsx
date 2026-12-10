import Link from "next/link";
export default function NotFound() {
  return (
    <div className="py-24 text-center">
      <div className="font-mono text-sm text-primary">404</div>
      <h1 className="mt-2 text-2xl font-semibold">Not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">This record does not exist in the current workspace.</p>
      <Link href="/" className="mt-4 inline-block text-sm text-primary hover:underline">
        Back to dashboard
      </Link>
    </div>
  );
}
