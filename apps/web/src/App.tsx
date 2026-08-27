import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { RequireAuth } from "./components/RequireAuth";
import { AuthPage } from "./pages/AuthPage";
import { CookbooksPage } from "./pages/CookbooksPage";
import { GroceriesPage } from "./pages/GroceriesPage";
import { LibraryPage } from "./pages/LibraryPage";
import { MealPlanPage } from "./pages/MealPlanPage";
import { RecipePage } from "./pages/RecipePage";
import { SettingsPage } from "./pages/SettingsPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route path="/" element={<LibraryPage />} />
          <Route path="/recipes/:id" element={<RecipePage />} />
          <Route path="/cookbooks" element={<CookbooksPage />} />
          <Route path="/meal-plan" element={<MealPlanPage />} />
          <Route path="/groceries" element={<GroceriesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
