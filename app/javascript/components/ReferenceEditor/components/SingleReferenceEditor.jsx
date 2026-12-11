import React, {useState, useEffect, useMemo} from 'react';
import { AsyncPaginate } from 'react-select-async-paginate';
import striptags from 'striptags';
import ReactSelect from 'react-select';

const SingleReferenceEditor = (props) => {
  const {
    srcRef,
    req,
    items: itemsProps,
    selectedReference,
    fields,
    itemsUrl,
    loadingMessage,
    searchPlaceholder,
    noOptionsMessage,
    filterPlaceholder
  } = props

  const [selectedFilter, setSelectedFilter] = useState(null)

  const editorId = `${srcRef}-editor`;
  const filterId = `${srcRef}-filters`;

  const getItemName = (item) => {
    if (!selectedFilter || !item[selectedFilter.value]) {
      return striptags(item.default_display_name);
    }
    return `${striptags(item.default_display_name)} - ${item[selectedFilter.value]}`;
  }

  const getJSONItem = (item) => ({
    value: item.id,
    label: getItemName(item),
    item
  });

  // The selected item itself, not its option: the option label depends
  // on the current filter.
  const [selectedItem, setSelectedItem] = useState(() =>
    selectedReference?.length === 1 ? selectedReference[0] : null
  )
  const isValid = !req || !!selectedItem?.id

  const filterOptions = useMemo(() =>
    fields
      .filter(field => field.human_readable)
      .map(field => ({value: field.slug, label: field.name})),
    [fields]
  );

  // Save to DOM
  useEffect(() => {
    const domElement = document.getElementById(srcRef);
    if (domElement) {
      const value = selectedItem?.id ? JSON.stringify(selectedItem.id) : '';
      domElement.value = value;
    }
  }, [selectedItem, srcRef]);

  const handleSelectItem = (option, event) => {
    if (!event || event.action !== "pop-value" || !req) {
      setSelectedItem(option?.item || null);
    }
  };

  const handleSelectFilter = (filter) => {
    setSelectedFilter(filter);
  };

  const loadOptions = async (search, loadedOptions, {page}) => {
    if (itemsProps.length < 25) {
      const searchLower = search.toLowerCase();
      const options = itemsProps
        .map(item => getJSONItem(item))
        .filter(item => !search || (item.label && item.label.toLowerCase().includes(searchLower)));

      return {
        options,
        hasMore: false,
        additional: { page }
      };
    }

    if (itemsProps.length === 25) {
      const response = await fetch(`${itemsUrl}?search=${encodeURIComponent(search)}&page=${page}`);
      const data = await response.json();

      return {
        options: data.items.map(item => getJSONItem(item)),
        hasMore: data.hasMore,
        additional: { page: page + 1 }
      };
    }

    return { options: [], hasMore: false, additional: { page } };
  };

  return (
    <div className="input-group single-reference-container"
         style={isValid ? {} : {border: '2px solid #f00'}}
    >
      <AsyncPaginate
        key={selectedFilter?.value || 'no-filter'} // Force re-render when filter changes
        id={editorId}
        className="single-reference flex-fill"
        classNamePrefix="select"
        debounceTimeout={800}
        isClearable={!req}
        isMulti={false}
        isSearchable={true}
        loadingMessage={() => loadingMessage}
        loadOptions={loadOptions}
        onChange={handleSelectItem}
        placeholder={searchPlaceholder}
        noOptionsMessage={noOptionsMessage}
        value={selectedItem ? getJSONItem(selectedItem) : null}
        additional={{ page: 1 }}
      />
      <div className="input-group-addon">
        <ReactSelect
          id={filterId}
          className="single-reference-filter"
          classNamePrefix="select"
          isSearchable={false}
          isClearable={true}
          value={selectedFilter}
          onChange={handleSelectFilter}
          options={filterOptions}
          placeholder={filterPlaceholder}
          noOptionsMessage={noOptionsMessage}
        />
      </div>
    </div>
  )
}

export default SingleReferenceEditor;
