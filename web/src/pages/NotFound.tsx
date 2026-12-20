import { Link } from 'react-router';
import { PageHeader } from '../components/ui';
import { useTitle } from '../lib/useTitle';

export default function NotFound() {
  useTitle('Page not found');
  return (
    <>
      <PageHeader title="Page not found" description="There is nothing at this address." />
      <Link className="btn btn-primary" to="/">
        Go to Compare
      </Link>
    </>
  );
}
