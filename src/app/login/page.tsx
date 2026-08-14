import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { redirect } = await searchParams;
  return (
    <div className="container-content flex min-h-[70vh] items-center py-12">
      <AuthForm mode="login" redirectTo={redirect || "/dashboard"} />
    </div>
  );
}
