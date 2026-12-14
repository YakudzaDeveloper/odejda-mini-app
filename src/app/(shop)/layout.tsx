import { TabBar } from "@/components/shop/TabBar";

export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <div className="mx-auto max-w-[640px]" style={{ paddingBottom: "calc(var(--tabbar-h) + var(--safe-bottom) + 16px)" }}>
        {children}
      </div>
      <TabBar />
    </>
  );
}
