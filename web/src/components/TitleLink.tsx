import type { Ref } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { titlePath, useDetailNavigation } from '../lib/detailNav'

type TitleLinkProps = Omit<LinkProps, 'to' | 'state' | 'replace'> & {
  itemId: string
  ref?: Ref<HTMLAnchorElement>
}

/** Link that opens a title in the detail modal over the current page. */
export function TitleLink({ itemId, ...props }: TitleLinkProps) {
  const { state, replace } = useDetailNavigation()
  return <Link to={titlePath(itemId)} state={state} replace={replace} {...props} />
}
