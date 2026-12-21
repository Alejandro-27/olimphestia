"use client";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { formatCurrency } from "@/lib/utils";

const revenueConfig = {
  ingresos: { label: "Ingresos", color: "var(--chart-1)" },
  gastos: { label: "Gastos", color: "var(--chart-2)" },
} satisfies ChartConfig;

const statusConfig = {
  libre: { label: "Libre", color: "var(--chart-2)" },
  ocupada: { label: "Ocupada", color: "var(--chart-1)" },
  mantenimiento: { label: "Mantenimiento", color: "var(--chart-3)" },
  limpieza: { label: "Limpieza", color: "var(--chart-4)" },
} satisfies ChartConfig;

const salesConfig = {
  amount: { label: "Ventas", color: "var(--chart-3)" },
} satisfies ChartConfig;

const pieConfig = {
  desayunos: { label: "Desayunos", color: "var(--chart-1)" },
  almuerzos: { label: "Almuerzos", color: "var(--chart-4)" },
  cenas: { label: "Cenas", color: "var(--chart-5)" },
  snacks: { label: "Snacks", color: "var(--chart-2)" },
  bebidas: { label: "Bebidas", color: "var(--chart-3)" },
} satisfies ChartConfig;

export function RevenueChart({
  data,
}: {
  data: { month: string; ingresos: number; gastos: number }[];
}) {
  return (
    <ChartContainer config={revenueConfig} className="h-[280px] w-full">
      <BarChart data={data} barGap={4}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
        />
        <ChartTooltip
          content={<ChartTooltipContent formatter={(value) => formatCurrency(Number(value))} />}
        />
        <Bar dataKey="ingresos" fill="var(--color-ingresos)" radius={[4, 4, 0, 0]} />
        <Bar dataKey="gastos" fill="var(--color-gastos)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

export function OccupancyStatusChart({
  data,
}: {
  data: { name: string; count: number; fill: string }[];
}) {
  return (
    <ChartContainer config={statusConfig} className="h-[280px] w-full">
      <BarChart data={data}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} tickMargin={8} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
          {data.map((entry, idx) => (
            <Cell key={idx} fill={entry.fill} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

export function CateringCategoryChart({
  data,
}: {
  data: { name: string; value: number; fill: string }[];
}) {
  return (
    <ChartContainer config={pieConfig} className="h-[280px] w-full max-w-[300px]">
      <PieChart>
        <ChartTooltip
          content={<ChartTooltipContent formatter={(value) => formatCurrency(Number(value))} />}
        />
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          strokeWidth={2}
        >
          {data.map((entry, index) => (
            <Cell key={index} fill={entry.fill} />
          ))}
        </Pie>
      </PieChart>
    </ChartContainer>
  );
}

export function DailySalesChart({ data }: { data: { day: string; amount: number }[] }) {
  return (
    <ChartContainer config={salesConfig} className="h-[280px] w-full">
      <BarChart data={data}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(v) => formatCurrency(v)}
        />
        <ChartTooltip
          content={<ChartTooltipContent formatter={(value) => formatCurrency(Number(value))} />}
        />
        <Bar dataKey="amount" fill="var(--color-amount)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
