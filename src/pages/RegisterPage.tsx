import Register from "@/features/auth/Register";

export function RegisterPage() {
  return (
    <div className="relative min-h-screen bg-background flex flex-col justify-center py-6 px-4 overflow-hidden">
      {/* Element decorativ ambiental inovativ */}
      
      <div className="relative z-10">
        <Register />
      </div>
    </div>
  );
}

export default RegisterPage;
