import { FlavorModal } from "@/components/catalog/FlavorModal";
import { Catalog } from "@/components/catalog/Catalog";
import { PackDrawer } from "@/components/catalog/PackDrawer";
import { Cursor } from "@/components/effects/Cursor";
import { Loader } from "@/components/effects/Loader";
import { ScoreEngine } from "@/components/effects/ScoreEngine";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MobileDock, Toast } from "@/components/layout/Overlays";
import { Arena } from "@/components/sections/Arena";
import { Nazuna } from "@/components/sections/Nazuna";
import { News } from "@/components/sections/News";
import { Saga } from "@/components/sections/Saga";
import { Ticker } from "@/components/sections/Ticker";

export default function HomePage() {
  return (
    <>
      <Loader />
      <Header />

      <main>
        <Saga />
        <Ticker />
        <Nazuna />
        <News />
        <Arena />
        <Catalog />
      </main>

      <Footer />

      <FlavorModal />
      <PackDrawer />
      <Toast />
      <MobileDock />
      <Cursor />
      <ScoreEngine />
    </>
  );
}
