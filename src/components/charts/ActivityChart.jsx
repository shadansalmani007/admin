import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
);

function ActivityChart({ labels, bookings, completed }) {
  const data = {
    labels,
    datasets: [
      {
        label: "Bookings",
        data: bookings,
        borderColor: "#6366f1",
        backgroundColor: "rgba(99, 102, 241, 0.18)",
        borderWidth: 2.5,
        pointBackgroundColor: "#6366f1",
        pointRadius: 4,
        pointHoverRadius: 6,
        fill: true,
        tension: 0.4,
      },
      {
        label: "Completed",
        data: completed,
        borderColor: "#10b981",
        backgroundColor: "rgba(16, 185, 129, 0.16)",
        borderWidth: 2.5,
        pointBackgroundColor: "#10b981",
        pointRadius: 4,
        pointHoverRadius: 6,
        fill: true,
        tension: 0.4,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: "#64748b", font: { family: "Manrope", weight: "600" } },
      },
      y: {
        ticks: { color: "#94a3b8", font: { family: "Manrope" } },
        grid: { color: "rgba(148, 163, 184, 0.15)" },
      },
    },
  };

  return <Line data={data} options={options} />;
}

export default ActivityChart;
