import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/Forms";
import { lightCard, lightLink } from "@/components/light-ui";

export const metadata: Metadata = { title: "Reset password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const query = await searchParams;
  const token = query.token?.trim() ?? "";

  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 md:py-12">
      <div className={lightCard}>
        <h1 className="font-serif text-[40px] leading-[1.05] md:text-5xl">Reset password</h1>
        {token.length < 20 ? (
          <p className="mt-4 text-sm leading-relaxed">
            This reset link is missing its token.{" "}
            <Link href="/forgot-password" className={lightLink}>
              Request a new one
            </Link>
            .
          </p>
        ) : (
          <div className="mt-6">
            <ResetPasswordForm token={token} />
          </div>
        )}
      </div>
    </div>
  );
}
