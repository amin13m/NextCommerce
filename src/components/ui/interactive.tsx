"use client"

import { useEffect, useRef, useState } from "react"
import { Upload, Plus, Minus, X, Check } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "./primitives"

/* ==========================================================================
   File Dropzone
   ========================================================================== */

interface FileDropzoneProps {
  name?: string
  multiple?: boolean
  accept?: string
  onFilesChange?: (files: File[]) => void
}

export function FileDropzone({
  name,
  multiple = false,
  accept,
  onFilesChange,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [files, setFiles] = useState<File[]>([])

  function updateFiles(fileList: FileList | null) {
    if (!fileList) return
    const nextFiles = Array.from(fileList)
    setFiles(nextFiles)
    onFilesChange?.(nextFiles)
  }

  function handleDrop(fileList: FileList) {
    const nextFiles = multiple
      ? Array.from(fileList)
      : Array.from(fileList).slice(0, 1)

    if (inputRef.current) {
      const dataTransfer = new DataTransfer()
      nextFiles.forEach((file) => dataTransfer.items.add(file))
      inputRef.current.files = dataTransfer.files
    }

    setFiles(nextFiles)
    onFilesChange?.(nextFiles)
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragging(false)

          if (e.dataTransfer.files.length > 0) {
            handleDrop(e.dataTransfer.files)
          }
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition",
          isDragging
            ? "border-primary bg-primary-soft"
            : "border-border-strong hover:border-primary/50 hover:bg-muted/40"
        )}
      >
        <Upload className="mb-3 h-8 w-8 text-muted-foreground" />

        <p className="font-medium">فایل‌ها را اینجا رها کنید</p>

        <p className="mt-1 text-sm text-muted-foreground">
          یا برای انتخاب فایل کلیک کنید
        </p>

        <input
          ref={inputRef}
          type="file"
          name={name}
          multiple={multiple}
          accept={accept}
          className="hidden"
          onChange={(e) => updateFiles(e.target.files)}
        />
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((file) => (
            <div
              key={file.name}
              className="flex items-center justify-between rounded-xl border border-border p-3"
            >
              <span className="truncate text-sm">{file.name}</span>

              <span className="text-xs text-muted-foreground">
                {(file.size / 1024).toFixed(1)} KB
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ==========================================================================
   Item Selector
   ========================================================================== */

interface SelectItem {
  id: string
  label: string
}

interface ItemSelectorProps {
  items: SelectItem[]
  value: string[]
  onChange: (value: string[]) => void
}

export function ItemSelector({
  items,
  value,
  onChange,
}: ItemSelectorProps) {
  function toggle(id: string) {
    if (value.includes(id)) {
      onChange(value.filter((v) => v !== id))
    } else {
      onChange([...value, id])
    }
  }

  return (
    <div className="grid gap-2">
      {items.map((item) => {
        const selected = value.includes(item.id)

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => toggle(item.id)}
            className={cn(
              "flex items-center justify-between rounded-xl border p-3 text-right transition",
              selected
                ? "border-primary bg-primary-soft"
                : "border-border hover:bg-muted"
            )}
          >
            <span>{item.label}</span>

            {selected && <Check className="h-4 w-4 text-primary" />}
          </button>
        )
      })}
    </div>
  )
}

/* ==========================================================================
   Editable List
   ========================================================================== */

interface EditableListProps {
  items: string[]
  onChange: (items: string[]) => void
  placeholder?: string
}

export function EditableList({
  items,
  onChange,
  placeholder = "مورد جدید",
}: EditableListProps) {
  const [value, setValue] = useState("")

  function addItem() {
    const text = value.trim()
    if (!text) return

    onChange([...items, text])
    setValue("")
  }

  function removeItem(index: number) {
    onChange(items.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          className="flex-1 rounded-xl border border-border bg-card px-4 py-2 outline-none focus:border-primary"
        />

        <Button type="button" onClick={addItem}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-2">
        {items.map((item, index) => (
          <div
            key={`${item}-${index}`}
            className="flex items-center justify-between rounded-xl border border-border p-3"
          >
            <span>{item}</span>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => removeItem(index)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ==========================================================================
   Quantity Selector
   ========================================================================== */

interface QuantitySelectorProps {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
}

export function QuantitySelector({
  value,
  onChange,
  min = 1,
  max = 99,
}: QuantitySelectorProps) {
  return (
    <div className="inline-flex items-center rounded-xl border border-border">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
      >
        <Minus className="h-4 w-4" />
      </Button>

      <span className="w-12 text-center font-medium">{value}</span>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  )
}





import {
  useMemo,

  type ReactNode,
} from "react"

import {
  Input,
  Label,
} from "@/components/ui"

export interface FilterAutocompleteOption {
  name: string
  slug: string
  productCount?: number
}

interface FilterAutocompleteProps {
  id: string
  label: string
  placeholder?: string
  icon?: ReactNode
  options: FilterAutocompleteOption[]
  value: string
  onChange: (value: string) => void
  onSelect: (
    option: FilterAutocompleteOption
  ) => void
}

export function FilterAutocomplete({
  id,
  label,
  placeholder,
  icon,
  options,
  value,
  onChange,
  onSelect,
}: FilterAutocompleteProps) {

  const [focused, setFocused] =
    useState(false)

  const inputRef =
    useRef<HTMLInputElement>(null)

  const filteredOptions = useMemo(() => {

    const query =
      value.trim().toLowerCase()

    if (!query) {
      return options
    }

    return options.filter((option) =>
      option.name
        .toLowerCase()
        .includes(query)
    )

  }, [options, value])

  const handleSelect = (
    option: FilterAutocompleteOption
  ) => {

    onSelect(option)

    setFocused(false)

    inputRef.current?.blur()
  }

  return (
    <div className="relative space-y-1.5">

      <div className="flex items-center gap-1.5">

        {icon}

        <Label
          htmlFor={id}
          className="text-xs"
        >
          {label}
        </Label>

      </div>

      <Input
        ref={inputRef}
        id={id}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={() => {
          setFocused(true)
        }}
        onBlur={() => {
          setFocused(false)
        }}
        onChange={(event) => {
          onChange(
            event.target.value
          )
        }}
      />

      {focused &&
        filteredOptions.length > 0 && (
          <div
            className="
							absolute
							left-0
							right-0
							top-full
							z-50
							-mt-px
							max-h-60
							overflow-y-auto
							rounded-b-md
							border
							border-border
							bg-popover/95
							p-1
							shadow-xl
							backdrop-blur-xl
						"
          >

            {filteredOptions.map(
              (option) => (
                <button
                  key={option.slug}
                  type="button"
                  className="
										block
										w-full
										rounded-sm
										px-3
										py-2
										text-right
										text-sm
										transition-colors
										hover:bg-accent
									"
                  onMouseDown={(event) => {
                    event.preventDefault()

                    handleSelect(
                      option
                    )
                  }}
                >

                  <div className="flex items-center justify-between gap-2">

                    <span className="min-w-0 truncate">
                      {option.name}
                    </span>

                    {option.productCount !== undefined && (
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {option.productCount}
                      </span>
                    )}

                  </div>

                </button>
              )
            )}

          </div>
        )}

    </div>
  )
}




interface ScrollToTopProps {
  scrollRef: React.RefObject<HTMLElement | null>
}

export function ScrollToTop({
  scrollRef,
}: ScrollToTopProps) {
  const [visible, setVisible] =
    useState(false)

  useEffect(() => {
    const element = scrollRef.current

    if (!element) {
      return
    }

    const handleScroll = () => {
      setVisible(element.scrollTop > 40)
    }

    element.addEventListener(
      "scroll",
      handleScroll,
      { passive: true }
    )

    return () => {
      element.removeEventListener(
        "scroll",
        handleScroll
      )
    }
  }, [scrollRef])

  if (!visible) {
    return null
  }

  return (
    <button
      type="button"
      aria-label="بازگشت به بالا"
      onClick={() => {
        scrollRef.current?.scrollTo({
          top: 0,
          behavior: "smooth",
        })
      }}
      className="
        fixed
        left-4
        top-[90px]
        z-[100]
        flex
        size-10
        items-center
        justify-center
        rounded-full
        border
        border-border/60
        bg-background/80
        shadow-lg
        backdrop-blur-md
        transition-all
        duration-200
        hover:scale-105
        hover:bg-muted-background
        active:scale-95
        rotate-90
         shadow-[0_8px_24px_rgba(0,0,0,0.12)]
      "
    >
      {">"}
    </button>
  )
}