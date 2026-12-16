import { SampleLabelsPage } from '@features/sample-labels/workspace';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/admin/sample-labels')({ component: SampleLabelsPage });
