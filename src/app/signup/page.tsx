import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <div className="container-content flex min-h-[70vh] items-center py-12">
      <AuthForm mode="signup" />
    </div>
  );
}
