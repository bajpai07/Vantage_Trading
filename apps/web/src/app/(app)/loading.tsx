import { SkeletonRows } from '../../components/ui';

/** The loading state of every private page: fixed-height placeholder rows, so nothing jumps when data arrives. */
export default function Loading() {
  return (
    <div>
      <div className="mb-3 h-[26px] w-40 skeleton" aria-hidden="true" />
      <SkeletonRows rows={6} label="Loading your data" />
    </div>
  );
}
