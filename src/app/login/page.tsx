import { Suspense } from "react";
import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BrandMark } from "@/components/shared/brand";
import { getMessages } from "@/i18n";
import { LoginForm } from "./login-form";
import { DevLogin } from "./dev-login";
import { devLoginEnabled } from "@/lib/invitation/backend";

const t = getMessages();
export const metadata: Metadata = { title: t.login.title };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 py-16">
      <div className="text-center">
        <BrandMark />
      </div>
      <Card>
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
          {error === "acceso" ? t.login.noAccess : t.login.linkError}
        </p>
      )}
      {devLoginEnabled ? <DevLogin next={next} /> : <LoginForm next={next} />}
    </>
  );
}
