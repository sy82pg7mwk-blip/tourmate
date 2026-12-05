import Link from "next/link";

export default function NotFound() {
  return (
    <div className="space-y-3 py-10 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <Link href="/" className="btn-primary">
        Go to tournaments
      </Link>
    </div>
  );
}
