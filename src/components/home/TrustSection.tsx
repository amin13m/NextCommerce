import Container from "@/components/layouts/Container"
import TrustItems from "./TrustItems"

const items = [
  ["ارسال سریع", "ارسال سریع و مطمئن سفارش‌ها"],
  ["ضمانت اصالت", "تضمین اصالت تمام محصولات"],
  ["بازگشت آسان", "امکان بازگشت طبق شرایط فروشگاه"],
  ["پشتیبانی", "پشتیبانی در تمام مراحل خرید"],
] as const

export default function TrustSection() {
  return (
    <section className="border-y border-border bg-muted/30 py-2 sm:py-5">
      <Container>
        <TrustItems items={items} />
      </Container>
    </section>
  )
}