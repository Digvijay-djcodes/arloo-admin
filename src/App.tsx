import AppRoutes from "@/routes/AppRoutes";
import { AuthProvider } from "@/context/AuthContext"; // Import your new provider

function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;