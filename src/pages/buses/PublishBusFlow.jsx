import { useParams, useSearchParams } from "react-router-dom";
import TripSetupWizard from "./trip-setup/TripSetupWizard";

function PublishBusFlow() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const initialRouteId = searchParams.get("route") || searchParams.get("routeId") || "";

  return <TripSetupWizard busId={id} initialRouteId={initialRouteId} />;
}

export default PublishBusFlow;
