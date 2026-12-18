import { Suspense } from "react";
import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Logo } from "@/components/shared/brand";
import { getMessages } from "@/i18n";
import { LoginForm } from "./login-form";
import { DevLogin } from "./dev-login";
import { GoogleButton } from "./google-button";
import { devLoginEnabled } from "@/lib/invitation/backend";

const t = getMessages();
export const metadata: Metadata = { title: t.login.title };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="relative isolate flex w-full flex-1 flex-col items-center justify-center px-5 py-16">
      <div aria-hidden className="az-pattern absolute inset-0 -z-10 opacity-[0.2] [mask-image:radial-gradient(ellipse_55%_60%_at_50%_50%,transparent_35%,#000_85%)]" />
      <div className="flex w-full max-w-md flex-col gap-10">
        <Link href="/" className="mx-auto rounded-sm px-2 pt-6 pb-2 text-[2.6rem]">
          <Logo />
        </Link>
        <Card className="shadow-[0_30px_60px_-40px_rgb(31_39_28/0.45)]">
        <CardHeader className="text-center">
          <CardTitle className="font-heading text-3xl font-medium">{t.login.title}</CardTitle>
          <CardDescription>{t.login.subtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<LoginForm />}>
            <LoginFormWithParams searchParams={searchParams} />
          </Suspense>
        </CardContent>
        </Card>
      </div>
    </main>
  );
}

async function LoginFormWithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const error = typeof params.error === "string" ? params.error : undefined;
  return (
    <>
      {error && (
        <p role="alert" className="mb-4 rounded-md bg-destructive/10 p-3 text-sm">
          {error === "acceso" ? t.login.noAccess : error === "google" ? t.login.googleNoAccess : t.login.linkError}
        </p>
      )}
      {devLoginEnabled ? (
        <DevLogin next={next} />
      ) : (
        <div className="space-y-5">
          <GoogleButton next={next} />
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span aria-hidden className="h-px flex-1 bg-border" />
            {t.login.orEmail}
            <span aria-hidden className="h-px flex-1 bg-border" />
          </div>
          <LoginForm next={next} />
        </div>
      )}
    </>
  );
}
