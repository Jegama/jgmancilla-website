"use client"

import * as React from "react"
import { DayPicker } from "react-day-picker"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

export type CalendarProps = React.ComponentProps<typeof DayPicker>

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  const navButton = cn(
    buttonVariants({ variant: "outline" }),
    "relative z-10 h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100"
  )
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("relative p-3", className)}
      classNames={{
        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
        month: "space-y-4",
        month_caption: "flex justify-center pt-1 relative items-center",
        caption_label: "text-sm font-medium",
        nav: "absolute inset-x-4 top-3 flex items-center justify-between",
        button_previous: navButton,
        button_next: navButton,
        chevron: "h-4 w-4",
        month_grid: "w-full border-collapse space-y-1",
        weekdays: "flex",
        weekday:
          "text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]",
        week: "flex w-full mt-2",
        day: "relative h-9 w-9 p-0 text-center text-sm focus-within:z-20",
        day_button: cn(
          buttonVariants({ variant: "ghost" }),
          "h-9 w-9 p-0 font-normal"
        ),
        selected: cn(
          "first:rounded-l-md last:rounded-r-md",
          "[&:not(.day-range-middle,[data-outside])>button]:bg-primary [&:not(.day-range-middle,[data-outside])>button]:text-primary-foreground",
          // A standalone outside selection needs its own boundary.
          "data-outside:not-[.day-range]:rounded-md data-outside:not-[.day-range]:inset-ring data-outside:not-[.day-range]:inset-ring-muted-foreground"
        ),
        range_start: "day-range rounded-l-md bg-accent",
        range_end: "day-range rounded-r-md bg-accent",
        range_middle:
          "day-range day-range-middle bg-accent [&>button]:bg-accent [&>button]:text-accent-foreground",
        today:
          "not-aria-selected:[&>button]:bg-accent not-aria-selected:[&>button]:text-accent-foreground",
        // Tint the cell once so adjacent-month buttons leave no seams.
        outside:
          "text-muted-foreground aria-selected:bg-accent/15 aria-selected:[&>button]:bg-transparent aria-selected:[&>button]:text-muted-foreground",
        disabled: "text-muted-foreground opacity-50",
        hidden: "invisible",
        ...classNames,
      }}
      {...props}
    />
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
