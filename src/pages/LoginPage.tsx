import Login from "@/features/auth/Login";

export function LoginPage() {
  return (
    <div className="relative min-h-screen bg-background flex flex-col justify-center py-6 px-4 overflow-hidden">
      {/* Element decorativ ambiental inovativ */}
      
      <div className="relative z-10">
        <Login />
      </div>
    </div>
  );
}

export default LoginPage;
