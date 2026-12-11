import React, {useState, useEffect} from 'react';
import axiosWithRetry from '../../Http/modules/axiosWithRetry';
import SingleReferenceEditor from './SingleReferenceEditor';
import MultiReferenceEditor from './MultiReferenceEditor';
import Translations from '../../Translations/components/Translations';

const ReferenceEditor = (props) => {
  const {
    catalog,
    locale,
    itemType,
    noOptionsMessage,
    multiple,
    selectedReferences,
    srcRef,
    srcId,
    req,
  } = props

  const isCancelled = React.useRef(false);

  const [items, setItems] = useState([])
  const [fields, setFields] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)
  const [searchPlaceholder, setSearchPlaceholder] = useState('')
  const [selectPlaceholder, setSelectPlaceholder] = useState('')
  const [loadingMessage, setLoadingMessage] = useState('')
  const [filterPlaceholder, setFilterPlaceholder] = useState('')

  function loadInitialItems() {
    let config = {
      retry: 3,
      retryDelay: 1000,
    };

    axiosWithRetry.get(`/react/${catalog}/${locale}/${itemType}?page=1`, config).then(res => {
      if (!isCancelled.current) {
        setSearchPlaceholder(res.data.search_placeholder)
        setSelectPlaceholder(res.data.select_placeholder)
        setFilterPlaceholder(res.data.filter_placeholder)
        setLoadingMessage(res.data.loading_message)
        setItems(res.data.items)
        setFields(res.data.fields)
        setIsLoading(false)
      }
      return null;
    }).catch(error => {
      console.error('Failed to load the references:', error);
      if (!isCancelled.current) {
        setHasError(true)
        setIsLoading(false)
      }
    })
  }
  useEffect(() => {
    loadInitialItems()

    return () => {
      isCancelled.current = true;
    };
  }, [])

  function _getNoOptionsMessage() {
    return () => noOptionsMessage;
  }

  function renderEditor() {
    // Without the items, no editor is displayed: the hidden field keeps
    // the references it was rendered with.
    if (isLoading || hasError) return null;
    if (multiple)
      return <MultiReferenceEditor
        items={items}
        itemsUrl={`/react/${catalog}/${locale}/${itemType}`}
        fields={fields}
        searchPlaceholder={searchPlaceholder}
        filterPlaceholder={filterPlaceholder}
        selectedReferences={selectedReferences}
        srcRef={srcRef}
        srcId={srcId}
        req={req}
        noOptionsMessage={_getNoOptionsMessage()}
      />
    else
      return <SingleReferenceEditor
        items={items}
        itemsUrl={`/react/${catalog}/${locale}/${itemType}`}
        fields={fields}
        searchPlaceholder={selectPlaceholder}
        filterPlaceholder={filterPlaceholder}
        selectedReference={selectedReferences}
        loadingMessage={loadingMessage}
        srcRef={srcRef}
        srcId={srcId}
        req={req}
        noOptionsMessage={_getNoOptionsMessage()}
      />
  }

  return (
    <div className="referenceEditor">
      {isLoading && <div className="loader"></div>}
      {hasError && (
        <div className="alert alert-danger" role="alert">
          {Translations.messages['catalog_admin.items.reference_editor.loading_error']}
        </div>
      )}
      {renderEditor()}
    </div>
  );
}

export default ReferenceEditor;
