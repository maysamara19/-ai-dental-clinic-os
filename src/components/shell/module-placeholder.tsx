import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/feedback';

export function ModuleFoundationPage({
  title,
  emptyTitle,
  emptyDescription,
}: {
  title: string;
  emptyTitle: string;
  emptyDescription: string;
}) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState title={emptyTitle} description={emptyDescription} />
        </CardContent>
      </Card>
    </div>
  );
}
