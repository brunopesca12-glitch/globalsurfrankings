import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/Forms";
import { readMinimumAge } from "@/lib/min-age";
import { longDate, SEASON_ONE } from "@/lib/seasons";
import { walletFieldEnabled } from "@/lib/wallet";

export const metadata: Metadata = { title: "Sign up" };

export default function RegisterPage() {
  const minAge = readMinimumAge();
  const division = `Your age division comes from your age on ${longDate(SEASON_ONE.ageAsOf)}: Open, or Masters 40+ from age 40. Men and women are a gender division. The public name is a nickname.`;
  return (
    <div className="mx-auto max-w-lg px-5 py-12">
      <h1 className="font-serif text-5xl">Sign up</h1>
      <p className="mt-3 text-ink/75">
        {minAge === 18
          ? `One person, one account. You must be 18 or older. ${division}`
          : `One person, one account. You must be 13 or older. Ages 13 to 17 need a guardian's email before the account can enter. ${division}`}
      </p>
      <div className="mt-8">
        <RegisterForm minAge={minAge} showWallet={walletFieldEnabled()} />
      </div>
      <p className="mt-6 text-sm">
        Already registered?{" "}
        <Link href="/sign-in" className="text-ocean">
          Sign in
        </Link>
      </p>
    </div>
  );
}
