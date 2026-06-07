import { useParams } from "react-router-dom";
import TripSetupWizard from "./trip-setup/TripSetupWizard";

function PublishBusFlow() {
  const { id } = useParams();

  return <TripSetupWizard busId={id} />;
}

export default PublishBusFlow;
