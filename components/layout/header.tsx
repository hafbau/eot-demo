import { Button } from "@/components/ui/button"
import Link from "next/link"

export default function Header() {
  return (
    <header className="fixed top-0 left-0 right-0 h-64 bg-white border-b border-border-neutral shadow-header z-50">
      <div className="container mx-auto h-full flex items-center justify-between px-24 max-w-[1200px]">
        <Link href="/" className="text-primary-blue text-h3 font-bold">
          EOT Intelligence
        </Link>
        <Button className="bg-primary-blue text-white hover:bg-primary-blue-hover px-16 py-8 text-body-reg rounded-md">
          Request Demo
        </Button>
      </div>
    </header>
  )
}
