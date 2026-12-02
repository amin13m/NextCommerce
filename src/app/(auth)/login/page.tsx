import LoginForm from "../../feature/auth/components/form/LoginForm";

interface LoginPageProps {
  searchParams: Promise<{
    next?: string
  }>
}

export default async function LoginPage({
  searchParams,
}: LoginPageProps) {
  const params = await searchParams

  return <LoginForm nextPath={params.next} />
}
