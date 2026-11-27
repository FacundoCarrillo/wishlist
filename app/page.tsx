import { WishlistDashboard } from "@/components/wishlist-dashboard";
import { MOCK_WISHLIST_PRODUCTS } from "@/lib/wishlist";

export default function HomePage() {
  return <WishlistDashboard initialProducts={MOCK_WISHLIST_PRODUCTS} />;
}
